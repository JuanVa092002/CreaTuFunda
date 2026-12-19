import MaxWidthWrapper from '@/components/MaxWidthWrapper'
import Steps from '@/components/Steps'
import { ReactNode, Suspense } from 'react'

const Layout = ({ children }: { children: ReactNode }) => {
  return (
    <MaxWidthWrapper className='flex-1 flex flex-col'>
      <Suspense fallback={null}>
        <Steps />
      </Suspense>
      {children}
    </MaxWidthWrapper>
  )
}

export default Layout
