'use server'

import { db } from '@/db'
import { CaseColor, CaseFinish, CaseMaterial, PhoneModel } from '@prisma/client'

// Un diseño con un pedido pagado ya no se modifica (es lo que se va a imprimir)
async function assertConfigurationEditable(configId: string) {
  const paid = await db.order.findFirst({
    where: { configurationId: configId, isPaid: true },
    select: { id: true },
  })
  if (paid) throw new Error('This design has already been paid for and cannot be changed.')
}

export type SaveConfigArgs = {
  color: CaseColor
  customColorHex?: string | null
  finish: CaseFinish
  material: CaseMaterial
  model: PhoneModel
  configId: string
}

export async function saveConfig({
  color,
  customColorHex,
  finish,
  material,
  model,
  configId,
}: SaveConfigArgs) {
  await assertConfigurationEditable(configId)
  await db.configuration.update({
    where: { id: configId },
    data: {
      color,
      customColorHex: customColorHex ?? null,
      finish,
      material,
      model,
    },
  })
}
