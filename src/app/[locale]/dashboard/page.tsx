import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { db } from '@/db'
import { formatPrice } from '@/lib/utils'
import { getSessionUser } from '@/lib/auth'
import { isPaymentsEnabled } from '@/lib/stripe'
import { isWompiEnabled } from '@/lib/wompi'
import { getMessages, normalizeLocale } from '@/lib/i18n'
import { pageMetadata } from '@/lib/utils'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import StatusDropdown from './StatusDropdown'

// Panel de administración: no se indexa en buscadores
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale)
  return pageMetadata({ title: getMessages(locale).meta.dashboardTitle, locale, noIndex: true })
}

const Page = async ({ params }: { params: Promise<{ locale: string }> }) => {
  const user = await getSessionUser()
  const locale = normalizeLocale((await params).locale)
  const t = getMessages(locale).dashboard

  const ADMIN_EMAIL = process.env.ADMIN_EMAIL

  if (!user || !ADMIN_EMAIL || user.email !== ADMIN_EMAIL) {
    return notFound()
  }

  const paymentsEnabled = isPaymentsEnabled() || isWompiEnabled()
  const paidFilter = paymentsEnabled ? { isPaid: true } : {}

  const orders = await db.order.findMany({
    where: {
      ...paidFilter,
      createdAt: {
        gte: new Date(new Date().setDate(new Date().getDate() - 7)),
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      user: true,
      shippingAddress: true,
    },
  })

  const lastWeekSum = await db.order.aggregate({
    where: {
      ...paidFilter,
      createdAt: {
        gte: new Date(new Date().setDate(new Date().getDate() - 7)),
      },
    },
    _sum: {
      amount: true,
    },
  })

  const lastMonthSum = await db.order.aggregate({
    where: {
      ...paidFilter,
      createdAt: {
        gte: new Date(new Date().setDate(new Date().getDate() - 30)),
      },
    },
    _sum: {
      amount: true,
    },
  })

  const WEEKLY_GOAL = 2_000_000
  const MONTHLY_GOAL = 10_000_000

  return (
    <div className='flex min-h-screen w-full bg-muted/40'>
      <div className='max-w-7xl w-full mx-auto flex flex-col sm:gap-4 sm:py-4'>
        <div className='flex flex-col gap-16'>
          <div className='grid gap-4 sm:grid-cols-2'>
            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>{t.lastWeek}</CardDescription>
                <CardTitle className='text-4xl'>
                  {formatPrice(lastWeekSum._sum.amount ?? 0)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className='text-sm text-muted-foreground'>
                  {t.ofGoal} {formatPrice(WEEKLY_GOAL)}
                </div>
              </CardContent>
              <CardFooter>
                <Progress
                  value={((lastWeekSum._sum.amount ?? 0) * 100) / WEEKLY_GOAL}
                />
              </CardFooter>
            </Card>
            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>{t.lastMonth}</CardDescription>
                <CardTitle className='text-4xl'>
                  {formatPrice(lastMonthSum._sum.amount ?? 0)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className='text-sm text-muted-foreground'>
                  {t.ofGoal} {formatPrice(MONTHLY_GOAL)}
                </div>
              </CardContent>
              <CardFooter>
                <Progress
                  value={((lastMonthSum._sum.amount ?? 0) * 100) / MONTHLY_GOAL}
                />
              </CardFooter>
            </Card>
          </div>

          <h1 className='text-4xl font-bold tracking-tight'>
            {t.incomingOrders}
          </h1>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.customer}</TableHead>
                <TableHead className='hidden sm:table-cell'>
                  {t.status}
                </TableHead>
                <TableHead className='hidden sm:table-cell'>
                  {t.payment}
                </TableHead>
                <TableHead className='hidden sm:table-cell'>
                  {t.purchaseDate}
                </TableHead>
                <TableHead className='text-right'>{t.amount}</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id} className='bg-accent'>
                  <TableCell>
                    <div className='font-medium'>
                      {order.shippingAddress?.name ?? order.user.email}
                    </div>
                    <div className='hidden text-sm text-muted-foreground md:inline'>
                      {order.user.email}
                    </div>
                  </TableCell>
                  <TableCell className='hidden sm:table-cell'>
                    <StatusDropdown id={order.id} orderStatus={order.status} />
                  </TableCell>
                  <TableCell className='hidden sm:table-cell'>
                    {order.isPaid ? t.paid : t.pendingHold}
                  </TableCell>
                  <TableCell className='hidden md:table-cell'>
                    {order.createdAt.toLocaleDateString(
                      locale === 'es' ? 'es-CO' : 'en-US'
                    )}
                  </TableCell>
                  <TableCell className='text-right'>
                    {formatPrice(order.amount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}

export default Page
