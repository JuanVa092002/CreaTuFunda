'use server'

import { BASE_PRICE, PRODUCT_PRICES } from '@/config/products'
import { db } from '@/db'
import { randomBytes } from 'crypto'
import { getSessionUser } from '@/lib/auth'
import { getLocale } from '@/lib/i18n-server'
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
    email: 'Ingresa un correo válido para enviarte la confirmación.',
    wompiOff: 'Los pagos con Wompi no están disponibles en este momento.',
    serverUrl: 'La tienda no está bien configurada (falta la URL del servidor).',
  },
  en: {
    notFound: "We couldn't find your design. Please create it again.",
    login: 'You need to be logged in to continue.',
    address: 'Please fill in name, street, city, country and phone.',
    email: 'Please enter a valid email to send you the confirmation.',
    wompiOff: 'Wompi payments are not available right now.',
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
  email: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const newAccessToken = () => randomBytes(24).toString('base64url')

async function upsertOrderWithShipping({
  userId,
  configId,
  shippingAddress,
}: {
  userId: string | null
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

  const contactEmail = shippingAddress.email?.trim().toLowerCase() ?? ''
  if (!EMAIL_RE.test(contactEmail)) {
    return fail('email')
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

  // Sin cuenta cada intento crea un pedido nuevo: no hay forma segura de reconocer al comprador
  const existingOrder = userId
    ? await db.order.findFirst({
        where: {
          userId,
          configurationId: configuration.id,
        },
        include: { shippingAddress: true },
      })
    : null

  if (existingOrder?.isPaid) {
    return { order: existingOrder, priceUsdCents, addressData, contactEmail }
  }

  const locale = await getLocale()

  const order = existingOrder
    ? await db.order.update({
        where: { id: existingOrder.id },
        data: {
          amount: priceUsdCents / 100,
          locale,
          contactEmail,
          accessToken: existingOrder.accessToken ?? newAccessToken(),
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
          contactEmail,
          accessToken: newAccessToken(),
          ...(userId ? { user: { connect: { id: userId } } } : {}),
          configuration: { connect: { id: configuration.id } },
          isPaid: false,
          shippingAddress: { create: addressData },
          billingAddress: { create: addressData },
        },
        include: { shippingAddress: true },
      })

  return { order, priceUsdCents, addressData, contactEmail }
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

  const { order, priceUsdCents, addressData, contactEmail } =
    await upsertOrderWithShipping({
      userId: user?.id ?? null,
      configId,
      shippingAddress,
    })

  if (order.isPaid) {
    return {
      url: `${serverUrl}/thank-you?orderId=${order.id}&t=${order.accessToken}`,
    }
  }

  const amountInCents = usdCentsToCopCents(priceUsdCents)
  const reference = `${order.id}-${Date.now()}`
  const url = buildWompiCheckoutUrl({
    reference,
    amountInCents,
    redirectUrl: `${serverUrl}/thank-you?orderId=${order.id}&t=${order.accessToken}`,
    customerEmail: contactEmail,
    customerName: addressData.name,
    customerPhone: addressData.phoneNumber,
  })

  return { url }
}
