'use server'

import { BASE_PRICE, PRODUCT_PRICES } from '@/config/products'
import { db } from '@/db'
import { getSessionUser } from '@/lib/auth'
import { sendOrderReceivedEmail } from '@/lib/email'
import { getLocale } from '@/lib/i18n-server'
import { getStripe, isPaymentsEnabled } from '@/lib/stripe'
import {
  buildWompiCheckoutUrl,
  isWompiEnabled,
  usdCentsToCopCents,
} from '@/lib/wompi'
import { CaseFinish, CaseMaterial, Order } from '@prisma/client'
import type { Locale } from '@/lib/i18n'

// Mensajes que llegan al usuario (se muestran en los avisos del resumen)
const MESSAGES: Record<Locale, Record<string, string>> = {
  es: {
    notFound: 'No encontramos tu diseño. Vuelve a crearlo, por favor.',
    login: 'Debes iniciar sesión para continuar.',
    address: 'Completa nombre, dirección, ciudad, país y teléfono.',
    paymentsOn: 'Los pagos están activos: usa el botón de pago.',
    wompiOff: 'Los pagos con Wompi no están disponibles en este momento.',
    paymentsOff: 'Los pagos no están disponibles en este momento.',
    serverUrl: 'La tienda no está bien configurada (falta la URL del servidor).',
  },
  en: {
    notFound: "We couldn't find your design. Please create it again.",
    login: 'You need to be logged in to continue.',
    address: 'Please fill in name, street, city, country and phone.',
    paymentsOn: 'Payments are enabled; use the payment checkout.',
    wompiOff: 'Wompi payments are not available right now.',
    paymentsOff: 'Payments are not available right now.',
    serverUrl: 'The store is misconfigured (missing server URL).',
  },
}

async function fail(key: keyof (typeof MESSAGES)['es']): Promise<never> {
  const locale = await getLocale()
  throw new Error(MESSAGES[locale]?.[key] ?? MESSAGES.es[key])
}

function calculateCasePrice(
  finish: CaseFinish | null,
  material: CaseMaterial | null
): number {
  let price = BASE_PRICE
  if (finish === 'textured') price += PRODUCT_PRICES.finish.textured
  if (material === 'polycarbonate')
    price += PRODUCT_PRICES.material.polycarbonate
  return price
}

export type ShippingAddressInput = {
  name: string
  street: string
  city: string
  postalCode: string
  country: string
  state?: string
  phoneNumber?: string
}

async function upsertOrderWithShipping({
  userId,
  configId,
  shippingAddress,
}: {
  userId: string
  configId: string
  shippingAddress: ShippingAddressInput
}) {
  const configuration = await db.configuration.findUnique({
    where: { id: configId },
  })
  if (!configuration) {
    return fail('notFound')
  }

  const name = shippingAddress.name.trim()
  const street = shippingAddress.street.trim()
  const city = shippingAddress.city.trim()
  const postalCode = shippingAddress.postalCode.trim()
  const country = shippingAddress.country.trim()
  const state = shippingAddress.state?.trim() || null
  const phoneNumber = shippingAddress.phoneNumber?.trim() || null

  // En Colombia muchas personas no conocen su código postal, pero la transportadora sí necesita el teléfono
  if (!name || !street || !city || !country || !phoneNumber) {
    return fail('address')
  }

  const priceUsdCents = calculateCasePrice(
    configuration.finish,
    configuration.material
  )
  const addressData = {
    name,
    street,
    city,
    postalCode,
    country,
    state,
    phoneNumber,
  }

  const existingOrder = await db.order.findFirst({
    where: {
      userId,
      configurationId: configuration.id,
    },
    include: { shippingAddress: true },
  })

  if (existingOrder?.isPaid) {
    return { order: existingOrder, priceUsdCents, addressData }
  }

  const locale = await getLocale()

  const order = existingOrder
    ? await db.order.update({
        where: { id: existingOrder.id },
        data: {
          amount: priceUsdCents / 100,
          locale,
          shippingAddress: existingOrder.shippingAddressId
            ? { update: addressData }
            : { create: addressData },
          billingAddress: existingOrder.billingAddressId
            ? { update: addressData }
            : { create: addressData },
        },
        include: { shippingAddress: true },
      })
    : await db.order.create({
        data: {
          amount: priceUsdCents / 100,
          locale,
          user: { connect: { id: userId } },
          configuration: { connect: { id: configuration.id } },
          isPaid: false,
          shippingAddress: { create: addressData },
          billingAddress: { create: addressData },
        },
        include: { shippingAddress: true },
      })

  return { order, priceUsdCents, addressData }
}

export const createDirectOrder = async ({
  configId,
  shippingAddress,
}: {
  configId: string
  shippingAddress: ShippingAddressInput
}) => {
  if (isPaymentsEnabled() || isWompiEnabled()) {
    return fail('paymentsOn')
  }

  const user = await getSessionUser()
  if (!user) {
    return fail('login')
  }

  const { order } = await upsertOrderWithShipping({
    userId: user.id,
    configId,
    shippingAddress,
  })

  const emailResult = order.shippingAddress
    ? await sendOrderReceivedEmail({
        to: user.email,
        orderId: order.id,
        orderDate: order.createdAt.toLocaleDateString(
          order.locale === 'en' ? 'en-US' : 'es-CO'
        ),
        shippingAddress: order.shippingAddress,
        locale: order.locale,
      })
    : { sent: false, reason: 'missing_shipping_address' }

  return { orderId: order.id, emailSent: emailResult.sent }
}

export const createWompiCheckoutSession = async ({
  configId,
  shippingAddress,
}: {
  configId: string
  shippingAddress: ShippingAddressInput
}) => {
  if (!isWompiEnabled()) {
    return fail('wompiOff')
  }

  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL
  if (!serverUrl) {
    return fail('serverUrl')
  }

  const user = await getSessionUser()
  if (!user) {
    return fail('login')
  }

  const { order, priceUsdCents, addressData } = await upsertOrderWithShipping({
    userId: user.id,
    configId,
    shippingAddress,
  })

  if (order.isPaid) {
    return { url: `${serverUrl}/thank-you?orderId=${order.id}` }
  }

  const amountInCents = usdCentsToCopCents(priceUsdCents)
  const reference = `${order.id}-${Date.now()}`
  const url = buildWompiCheckoutUrl({
    reference,
    amountInCents,
    redirectUrl: `${serverUrl}/thank-you?orderId=${order.id}`,
    customerEmail: user.email,
    customerName: addressData.name,
    customerPhone: addressData.phoneNumber,
  })

  return { url }
}

export const createCheckoutSession = async ({
  configId,
}: {
  configId: string
}) => {
  if (!isPaymentsEnabled()) {
    return fail('paymentsOff')
  }

  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL
  if (!serverUrl) {
    return fail('serverUrl')
  }

  const configuration = await db.configuration.findUnique({
    where: { id: configId },
  })

  if (!configuration) {
    return fail('notFound')
  }

  const user = await getSessionUser()

  if (!user) {
    return fail('login')
  }

  const price = calculateCasePrice(
    configuration.finish,
    configuration.material
  )

  let order: Order | undefined = undefined

  const existingOrder = await db.order.findFirst({
    where: {
      userId: user.id,
      configurationId: configuration.id,
    },
  })

  if (existingOrder) {
    order = existingOrder
  } else {
    order = await db.order.create({
      data: {
        amount: price / 100,
        userId: user.id,
        configurationId: configuration.id,
      },
    })
  }

  const stripe = getStripe()
  const locale = await getLocale()

  // Los precios del catálogo están en centavos de peso colombiano (BASE_PRICE = 56.000 COP).
  // Antes se enviaban como USD (cobraba US$56.000) y solo se permitía envío a DE/US.
  // price_data en línea evita crear un producto nuevo en Stripe por cada intento de pago.
  const stripeSession = await stripe.checkout.sessions.create({
    success_url: `${serverUrl}/thank-you?orderId=${order.id}`,
    cancel_url: `${serverUrl}/configure/preview?id=${configuration.id}`,
    mode: 'payment',
    locale: locale === 'en' ? 'en' : 'es',
    shipping_address_collection: { allowed_countries: ['CO'] },
    phone_number_collection: { enabled: true },
    metadata: {
      userId: user.id,
      orderId: order.id,
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'cop',
          unit_amount: price,
          product_data: {
            name:
              locale === 'en'
                ? 'Custom iPhone case — CreaTuFunda'
                : 'Funda personalizada para iPhone — CreaTuFunda',
            images: [configuration.croppedImageUrl ?? configuration.imageUrl],
          },
        },
      },
    ],
  })

  return { url: stripeSession.url }
}
