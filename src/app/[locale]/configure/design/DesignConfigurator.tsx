'use client'

import HandleComponent from '@/components/HandleComponent'
import { AspectRatio } from '@/components/ui/aspect-ratio'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn, formatPrice } from '@/lib/utils'
import NextImage from 'next/image'
import CloudImage from '@/components/CloudImage'
import { Rnd } from 'react-rnd'
import { RadioGroup } from '@headlessui/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  analyzeAndCleanImage,
  AnalyzedImageResult,
  ImageColorProfile,
  releaseAnalyzedImage,
} from '@/lib/color-matcher'
import {
  COLORS,
  FINISHES,
  MATERIALS,
  MODELS,
  UPCOMING_MODELS,
} from '@/validators/option-validator'
import { Label } from '@/components/ui/label'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import {
  ArrowRight,
  Check,
  ChevronsUpDown,
  Maximize,
  Minus,
  Pencil,
  Plus,
  Rotate3d,
  Sparkles,
} from 'lucide-react'
import CaseViewer from '@/components/case3d/CaseViewer'
import { BASE_PRICE } from '@/config/products'
import { uploadToCloudinary } from '@/lib/cloudinary-upload'
import { useToast } from '@/components/ui/use-toast'
import { useLocale } from '@/components/LanguageContext'
import { useMutation } from '@tanstack/react-query'
import { saveConfig as _saveConfig, SaveConfigArgs } from './actions'
import {
  requestUploadSignature,
  saveCroppedImage,
} from '../upload/actions'
import { useRouter } from 'next/navigation'

interface DesignConfiguratorProps {
  configId: string
  imageUrl: string
  imageDimensions: { width: number; height: number }
  // Elecciones ya guardadas (cuando se vuelve desde el resumen)
  saved?: {
    color: string | null
    customColorHex: string | null
    model: string | null
    material: string | null
    finish: string | null
  }
}

const DesignConfigurator = ({
  configId,
  imageUrl,
  imageDimensions,
  saved,
}: DesignConfiguratorProps) => {
  const { toast } = useToast()
  const { t } = useLocale()
  const router = useRouter()

  const { mutate: saveConfig, isPending } = useMutation({
    mutationKey: ['save-config'],
    mutationFn: async (args: SaveConfigArgs) => {
      await saveConfiguration()
      await _saveConfig(args)
    },
    onError: (error) => {
      console.error('[design] save failed', error)
      toast({
        title: t.design.errorTitle,
        description: t.design.errorDesc,
        variant: 'destructive',
      })
    },
    onSuccess: () => {
      router.push(`/configure/preview?id=${configId}`)
    },
  })

  const [options, setOptions] = useState<{
    color: (typeof COLORS)[number]
    model: (typeof MODELS.options)[number]
    material: (typeof MATERIALS.options)[number]
    finish: (typeof FINISHES.options)[number]
  }>({
    color: COLORS.find((c) => c.value === saved?.color) ?? COLORS[0],
    model: MODELS.options.find((m) => m.value === saved?.model) ?? MODELS.options[0],
    material:
      MATERIALS.options.find((m) => m.value === saved?.material) ??
      MATERIALS.options[0],
    finish:
      FINISHES.options.find((f) => f.value === saved?.finish) ?? FINISHES.options[0],
  })
  const hasSavedColor = Boolean(saved?.color)

  const [imageColorProfile, setImageColorProfile] =
    useState<ImageColorProfile | null>(null)
  const [analyzedImage, setAnalyzedImage] =
    useState<AnalyzedImageResult | null>(null)
  const [cleanBgEnabled, setCleanBgEnabled] = useState<boolean>(true)
  const [, setSmartMatchEnabled] = useState<boolean>(true)
  const [adaptedHex, setAdaptedHex] = useState<string | null>(
    saved?.customColorHex ?? null
  )

  useEffect(() => {
    let active = true
    let produced: AnalyzedImageResult | null = null
    analyzeAndCleanImage(imageUrl).then((result) => {
      if (!result) return
      if (!active) {
        releaseAnalyzedImage(result)
        return
      }
      produced = result
      setAnalyzedImage(result)
      setImageColorProfile(result.profile)
      setCleanBgEnabled(result.hasUniformBackground)
      // Si el cliente ya había elegido un color, se respeta; si no, se sugiere el tono de la foto
      if (!hasSavedColor) {
        setOptions((prev) => ({ ...prev, color: result.profile.closestColor }))
        setAdaptedHex(result.profile.hex)
      }
    })
    return () => {
      active = false
      releaseAnalyzedImage(produced)
    }
  }, [imageUrl, hasSavedColor])

  const activeBgHex = adaptedHex ?? options.color.hex
  const activeDisplayUrl =
    (cleanBgEnabled && analyzedImage?.transparentUrl) ||
    analyzedImage?.trimmedUrl ||
    imageUrl

  const [renderedDimension, setRenderedDimension] = useState({
    width: imageDimensions.width / 4,
    height: imageDimensions.height / 4,
  })

  const [renderedPosition, setRenderedPosition] = useState({
    x: 150,
    y: 205,
  })
  const [isFitted, setIsFitted] = useState(false)

  // Vista 3D en vivo: la imagen tal como está acomodada en el editor, sobre la funda real
  const [view, setView] = useState<'edit' | '3d'>('edit')
  const [has3d, setHas3d] = useState(false)
  const [designCanvas, setDesignCanvas] = useState<HTMLCanvasElement | null>(null)
  const displayImgRef = useRef<HTMLImageElement | null>(null)
  const [displayImgVersion, setDisplayImgVersion] = useState(0)
  const show3d = () => {
    setHas3d(true)
    setView('3d')
  }

  const phoneCaseRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Encuadre guardado en el navegador (relativo a la funda): al volver a editar desde el
  // resumen, la foto aparece exactamente como el cliente la dejó
  const placementKey = `ctf:placement:${configId}`
  const restorePlacement = (caseRect: DOMRect, containerRect: DOMRect) => {
    try {
      const saved = JSON.parse(localStorage.getItem(placementKey) ?? 'null') as {
        img: string
        x: number
        y: number
        w: number
        h: number
      } | null
      if (!saved || saved.img !== imageUrl || !(saved.w > 0) || !(saved.h > 0)) return false
      setRenderedDimension({
        width: Math.round(saved.w * caseRect.width),
        height: Math.round(saved.h * caseRect.height),
      })
      setRenderedPosition({
        x: Math.round(caseRect.left - containerRect.left + saved.x * caseRect.width),
        y: Math.round(caseRect.top - containerRect.top + saved.y * caseRect.height),
      })
      return true
    } catch {
      return false
    }
  }

  // La foto se centra y cubre toda la funda (al abrir y con el botón "Ajustar")
  const fitToCase = (useSaved = false) => {
    if (!phoneCaseRef.current || !containerRef.current) return
    const caseRect = phoneCaseRef.current.getBoundingClientRect()
    const containerRect = containerRef.current.getBoundingClientRect()
    const { width: imgW, height: imgH } = imageDimensions
    if (!imgW || !imgH || !caseRect.width) return
    if (useSaved && restorePlacement(caseRect, containerRect)) {
      setIsFitted(true)
      return
    }
    const scale = Math.max(caseRect.width / imgW, caseRect.height / imgH)
    const width = Math.round(imgW * scale)
    const height = Math.round(imgH * scale)
    setRenderedDimension({ width, height })
    setRenderedPosition({
      x: Math.round(caseRect.left - containerRect.left + (caseRect.width - width) / 2),
      y: Math.round(caseRect.top - containerRect.top + (caseRect.height - height) / 2),
    })
    setIsFitted(true)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => fitToCase(true), [imageDimensions])

  useEffect(() => {
    if (!isFitted || !phoneCaseRef.current || !containerRef.current) return
    const caseRect = phoneCaseRef.current.getBoundingClientRect()
    const containerRect = containerRef.current.getBoundingClientRect()
    if (!caseRect.width || !caseRect.height) return
    try {
      localStorage.setItem(
        placementKey,
        JSON.stringify({
          img: imageUrl,
          x: (renderedPosition.x - (caseRect.left - containerRect.left)) / caseRect.width,
          y: (renderedPosition.y - (caseRect.top - containerRect.top)) / caseRect.height,
          w: renderedDimension.width / caseRect.width,
          h: renderedDimension.height / caseRect.height,
        })
      )
    } catch {
      // Navegación privada o almacenamiento lleno: el editor funciona igual
    }
  }, [isFitted, renderedPosition, renderedDimension, placementKey, imageUrl])

  // Acercar o alejar sin mover el centro de la imagen (más fácil que las esquinas en el celular)
  const zoomImage = (factor: number) => {
    const caseWidth = phoneCaseRef.current?.getBoundingClientRect().width || 240
    const { width, height } = renderedDimension
    const ratio = width / Math.max(1, height)
    const minWidth = Math.max(caseWidth * 0.25, caseWidth * 0.25 * ratio)
    const nextWidth = Math.min(Math.max(width * factor, minWidth), caseWidth * 8)
    const nextHeight = nextWidth / ratio
    setRenderedDimension({ width: Math.round(nextWidth), height: Math.round(nextHeight) })
    setRenderedPosition({
      x: Math.round(renderedPosition.x + (width - nextWidth) / 2),
      y: Math.round(renderedPosition.y + (height - nextHeight) / 2),
    })
  }

  // Si cambia el tamaño de la ventana (o se gira el celular) la funda se recentra:
  // la imagen se desplaza con ella para no quedar desalineada
  useEffect(() => {
    const container = containerRef.current
    const phoneCase = phoneCaseRef.current
    if (!container || !phoneCase || typeof ResizeObserver === 'undefined') return
    const offset = () => {
      const c = container.getBoundingClientRect()
      const p = phoneCase.getBoundingClientRect()
      return { x: p.left - c.left, y: p.top - c.top }
    }
    let last = offset()
    const observer = new ResizeObserver(() => {
      const next = offset()
      const dx = next.x - last.x
      const dy = next.y - last.y
      last = next
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
      setRenderedPosition((pos) => ({ x: pos.x + dx, y: pos.y + dy }))
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let alive = true
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (!alive) return
      displayImgRef.current = img
      setDisplayImgVersion((v) => v + 1)
    }
    img.src = activeDisplayUrl
    return () => {
      alive = false
    }
  }, [activeDisplayUrl])

  useEffect(() => {
    if (view !== '3d') return
    const img = displayImgRef.current
    if (!img || !phoneCaseRef.current || !containerRef.current) return
    const caseRect = phoneCaseRef.current.getBoundingClientRect()
    const cont = containerRef.current.getBoundingClientRect()
    if (!caseRect.width) return
    const s = 1024 / caseRect.width
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = Math.round(caseRect.height * s)
    const g = c.getContext('2d')
    if (!g) return
    g.imageSmoothingQuality = 'high'
    g.drawImage(
      img,
      (renderedPosition.x - (caseRect.left - cont.left)) * s,
      (renderedPosition.y - (caseRect.top - cont.top)) * s,
      renderedDimension.width * s,
      renderedDimension.height * s
    )
    setDesignCanvas(c)
  }, [view, displayImgVersion, renderedPosition, renderedDimension])

  async function saveConfiguration() {
    if (!phoneCaseRef.current || !containerRef.current) {
      throw new Error('The design canvas is not ready yet. Please try again.')
    }

    const {
      left: caseLeft,
      top: caseTop,
      width,
      height,
    } = phoneCaseRef.current.getBoundingClientRect()

    const { left: containerLeft, top: containerTop } =
      containerRef.current.getBoundingClientRect()

    const leftOffset = caseLeft - containerLeft
    const topOffset = caseTop - containerTop

    const actualX = renderedPosition.x - leftOffset
    const actualY = renderedPosition.y - topOffset

    const userImage = new Image()
    userImage.crossOrigin = 'anonymous'
    userImage.src = activeDisplayUrl
    await new Promise((resolve, reject) => {
      userImage.onload = resolve
      userImage.onerror = () =>
        reject(new Error('The design image could not be loaded.'))
    })

    // El diseño se imprime: se exporta a la resolución real de la foto (2x a 4x la de pantalla)
    const printScale = Math.min(
      4,
      Math.max(2, userImage.naturalWidth / Math.max(1, renderedDimension.width))
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * printScale)
    canvas.height = Math.round(height * printScale)
    const ctx = canvas.getContext('2d')

    if (!ctx) {
      throw new Error('Your browser cannot render the design canvas.')
    }
    ctx.scale(printScale, printScale)
    ctx.imageSmoothingQuality = 'high'

    ctx.drawImage(
      userImage,
      actualX,
      actualY,
      renderedDimension.width,
      renderedDimension.height
    )

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    )
    if (!blob) {
      throw new Error('Your browser cannot export the design.')
    }
    const file = new File([blob], 'design.png', { type: 'image/png' })

    const signature = await requestUploadSignature('designs')
    const uploaded = await uploadToCloudinary({ file, signature })

    await saveCroppedImage({ configId, imageUrl: uploaded.secure_url })
  }

  return (
    <div className='relative mt-20 grid grid-cols-1 lg:grid-cols-3 mb-20 pb-20'>
      <div
        ref={containerRef}
        className='relative h-[37.5rem] overflow-hidden col-span-2 w-full max-w-4xl flex items-center justify-center rounded-lg border-2 border-dashed border-gray-300 p-12 text-center focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2'>
        <div className='absolute left-3 top-3 z-[80] flex rounded-full bg-white/90 p-1 shadow-sm ring-1 ring-zinc-900/10 backdrop-blur'>
          <button
            type='button'
            onClick={() => setView('edit')}
            aria-pressed={view === 'edit'}
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              view === 'edit' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            )}>
            <Pencil className='h-3.5 w-3.5' />
            {t.design.edit}
          </button>
          <button
            type='button'
            onClick={show3d}
            aria-pressed={view === '3d'}
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              view === '3d' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            )}>
            <Rotate3d className='h-3.5 w-3.5' />
            {t.design.view3d}
          </button>
        </div>

        {view === 'edit' && isFitted ? (
          <div className='absolute bottom-3 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-white/90 p-1 shadow-sm ring-1 ring-zinc-900/10 backdrop-blur'>
            <button
              type='button'
              onClick={() => zoomImage(1 / 1.15)}
              aria-label={t.design.zoomOut}
              title={t.design.zoomOut}
              className='flex h-8 w-8 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100'>
              <Minus className='h-4 w-4' />
            </button>
            <button
              type='button'
              onClick={() => fitToCase()}
              title={t.design.fitHint}
              className='flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100'>
              <Maximize className='h-3.5 w-3.5' />
              {t.design.fit}
            </button>
            <button
              type='button'
              onClick={() => zoomImage(1.15)}
              aria-label={t.design.zoomIn}
              title={t.design.zoomIn}
              className='flex h-8 w-8 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100'>
              <Plus className='h-4 w-4' />
            </button>
          </div>
        ) : null}

        {has3d && (
          <div
            className={cn(
              'absolute inset-0 z-[70] bg-[radial-gradient(ellipse_at_50%_38%,#ffffff_0%,#eff1ef_55%,#e1e5e2_100%)]',
              // invisible (visibility: hidden) también apaga los eventos del canvas 3D;
              // con solo opacity-0 el canvas seguía capturando el arrastre de la imagen
              view === '3d' ? 'visible' : 'invisible'
            )}
            aria-hidden={view !== '3d'}>
            <CaseViewer
              active={view === '3d'}
              allowSoftwareRendering
              className='h-full w-full'
              model={options.model.value}
              material={options.material.value}
              finish={options.finish.value}
              colorHex={activeBgHex}
              image={designCanvas}
            />
          </div>
        )}
        <div className='relative w-60 bg-opacity-50 pointer-events-none aspect-[896/1831]'>
          <AspectRatio
            ref={phoneCaseRef}
            ratio={896 / 1831}
            className='pointer-events-none relative z-50 aspect-[896/1831] w-full'>
            <NextImage
              fill
              priority
              sizes='240px'
              alt={`${options.model.label} phone case`}
              src={`/phone-templates/${options.model.value}.png`}
              className='pointer-events-none z-50 select-none'
            />
          </AspectRatio>
          <div className='absolute z-40 inset-0 left-[3px] top-px right-[3px] bottom-px rounded-[32px] shadow-[0_0_0_99999px_rgba(229,231,235,0.6)]' />
          <div
            className='absolute inset-0 left-[3px] top-px right-[3px] bottom-px rounded-[32px] transition-colors duration-300'
            style={{ backgroundColor: activeBgHex }}
          />
        </div>

        <Rnd
          size={renderedDimension}
          position={renderedPosition}
          onResizeStop={(_, __, ref, ___, { x, y }) => {
            setRenderedDimension({
              height: ref.offsetHeight,
              width: ref.offsetWidth,
            })

            setRenderedPosition({ x, y })
          }}
          onDragStop={(_, data) => {
            const { x, y } = data
            setRenderedPosition({ x, y })
          }}
          className={cn(
            'absolute z-20 border-[3px] border-primary transition-opacity duration-200',
            isFitted ? 'opacity-100' : 'opacity-0'
          )}
          lockAspectRatio
          resizeHandleComponent={{
            bottomRight: <HandleComponent />,
            bottomLeft: <HandleComponent />,
            topRight: <HandleComponent />,
            topLeft: <HandleComponent />,
          }}>
          <div className='relative w-full h-full'>
            <CloudImage
              src={activeDisplayUrl}
              fill
              priority
              sizes='(max-width: 640px) 90vw, 600px'
              alt='your image'
              className='pointer-events-none'
            />
          </div>
        </Rnd>
      </div>

      <div className='h-[37.5rem] w-full col-span-full lg:col-span-1 flex flex-col bg-white'>
        <ScrollArea className='relative flex-1 overflow-auto'>
          <div
            aria-hidden='true'
            className='absolute z-10 inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white pointer-events-none'
          />

          <div className='px-8 pb-12 pt-8'>
            <h2 className='tracking-tight font-bold text-3xl'>
              {t.design.title}
            </h2>

            <div className='w-full h-px bg-zinc-200 my-6' />

            <div className='relative mt-4 h-full flex flex-col justify-between'>
              <div className='flex flex-col gap-6'>
                <RadioGroup
                  value={options.color}
                  onChange={(val) => {
                    // Elegir un color es una decisión explícita: se aplica ese color exacto.
                    // El tono adaptado a la imagen solo se activa con su propio botón.
                    setOptions((prev) => ({
                      ...prev,
                      color: val,
                    }))
                    setSmartMatchEnabled(false)
                    setAdaptedHex(null)
                  }}>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <Label>
                      {t.design.colorLabel}:{' '}
                      {adaptedHex
                        ? t.design.customColor
                        : t.design.colors[options.color.value]}
                    </Label>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      {analyzedImage?.transparentUrl && (
                        <button
                          type='button'
                          onClick={() => setCleanBgEnabled((v) => !v)}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors',
                            cleanBgEnabled
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                          )}>
                          <Sparkles className='h-3 w-3 shrink-0' />
                          {cleanBgEnabled
                            ? t.design.cleanBgOn
                            : t.design.cleanBgOff}
                        </button>
                      )}
                      {imageColorProfile && (
                        <button
                          type='button'
                          aria-pressed={Boolean(adaptedHex)}
                          onClick={() => {
                            if (adaptedHex) {
                              setSmartMatchEnabled(false)
                              setAdaptedHex(null)
                              return
                            }
                            setSmartMatchEnabled(true)
                            setOptions((prev) => ({
                              ...prev,
                              color: imageColorProfile.closestColor,
                            }))
                            setAdaptedHex(imageColorProfile.hex)
                          }}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors',
                            adaptedHex
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                          )}>
                          <span
                            className='h-3 w-3 rounded-full border border-black/15 shrink-0'
                            style={{ backgroundColor: imageColorProfile.hex }}
                          />
                          <Sparkles className='h-3 w-3 shrink-0' />
                          {adaptedHex
                            ? t.design.smartColorActive
                            : t.design.smartColorMatchBtn}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className='mt-3 flex flex-wrap items-center gap-3'>
                    {COLORS.map((color) => (
                      <RadioGroup.Option
                        key={color.label}
                        value={color}
                        title={t.design.colors[color.value]}
                        className={cn(
                          'relative -m-0.5 flex cursor-pointer items-center justify-center rounded-full p-0.5 border-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary',
                          !adaptedHex && options.color.value === color.value
                            ? 'border-zinc-900'
                            : 'border-transparent hover:border-zinc-300'
                        )}>
                        <span
                          className='h-8 w-8 rounded-full border border-black/15 shadow-sm'
                          style={{ backgroundColor: color.hex }}
                        />
                      </RadioGroup.Option>
                    ))}
                  </div>
                </RadioGroup>

                <div className='relative flex flex-col gap-3 w-full'>
                  <Label>{t.design.modelLabel}</Label>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant='outline'
                        role='combobox'
                        aria-label={`${t.design.modelLabel}: ${options.model.label}`}
                        className='w-full justify-between'>
                        <span className='flex items-center gap-2'>
                          {options.model.label}
                          <span className='text-xs text-zinc-400 font-normal'>
                            {options.model.size}
                          </span>
                        </span>
                        <ChevronsUpDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className='max-h-72 overflow-y-auto w-[var(--radix-dropdown-menu-trigger-width)]'>
                      {MODELS.options.map((model) => [
                        <DropdownMenuItem
                          key={model.label}
                          className={cn(
                            'flex text-sm gap-1 items-center justify-between p-1.5 cursor-default hover:bg-zinc-100',
                            {
                              'bg-zinc-100':
                                model.label === options.model.label,
                            }
                          )}
                          onClick={() => {
                            setOptions((prev) => ({ ...prev, model }))
                          }}>
                          <span className='flex items-center'>
                            <Check
                              className={cn(
                                'mr-2 h-4 w-4',
                                model.label === options.model.label
                                  ? 'opacity-100'
                                  : 'opacity-0'
                              )}
                            />
                            {model.label}
                          </span>
                          <span className='text-xs text-zinc-400 pr-1'>
                            {model.size}
                          </span>
                        </DropdownMenuItem>,
                        // Modelos anunciados que aún no se venden: visibles pero no seleccionables
                        model.value === 'iphone18pro'
                          ? UPCOMING_MODELS.map((upcoming) => (
                              <DropdownMenuItem
                                key={upcoming.label}
                                disabled
                                className='flex text-sm gap-1 items-center justify-between p-1.5'>
                                <span className='flex items-center'>
                                  <span className='mr-2 h-4 w-4' />
                                  {upcoming.label}
                                </span>
                                <span className='rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500'>
                                  {t.design.comingSoon}
                                </span>
                              </DropdownMenuItem>
                            ))
                          : null,
                      ])}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {[MATERIALS, FINISHES].map(
                  ({ name, options: selectableOptions }) => (
                    <RadioGroup
                      key={name}
                      value={options[name]}
                      onChange={(val) => {
                        setOptions((prev) => ({
                          ...prev,
                          [name]: val,
                        }))
                        // Material y acabado se aprecian en 3D: se muestra el cambio al instante
                        show3d()
                      }}>
                      <Label>
                        {name === 'material'
                          ? t.design.materialLabel
                          : t.design.finishLabel}
                      </Label>
                      <div className='mt-3 space-y-4'>
                        {selectableOptions.map((option) => {
                          const translated =
                            name === 'material'
                              ? t.design.materials[
                                  option.value as keyof typeof t.design.materials
                                ]
                              : t.design.finishes[
                                  option.value as keyof typeof t.design.finishes
                                ]

                          return (
                          <RadioGroup.Option
                            key={option.value}
                            value={option}
                            className={({ active, checked }) =>
                              cn(
                                'relative block cursor-pointer rounded-lg bg-white px-6 py-4 shadow-sm border-2 border-zinc-200 focus:outline-none ring-0 focus:ring-0 outline-none sm:flex sm:justify-between',
                                {
                                  'border-primary': active || checked,
                                }
                              )
                            }>
                            <span className='flex items-center'>
                              <span className='flex flex-col text-sm'>
                                <RadioGroup.Label
                                  className='font-medium text-gray-900'
                                  as='span'>
                                  {translated?.label ?? option.label}
                                </RadioGroup.Label>

                                {(translated?.description ??
                                option.description) ? (
                                  <RadioGroup.Description
                                    as='span'
                                    className='text-gray-500'>
                                    <span className='block sm:inline'>
                                      {translated?.description ??
                                        option.description}
                                    </span>
                                  </RadioGroup.Description>
                                ) : null}
                              </span>
                            </span>

                            <RadioGroup.Description
                              as='span'
                              className='mt-2 flex text-sm sm:ml-4 sm:mt-0 sm:flex-col sm:text-right'>
                              <span className='font-medium text-gray-900 whitespace-nowrap'>
                                {option.price === 0
                                  ? t.design.included
                                  : `+ ${formatPrice(option.price / 100)}`}
                              </span>
                            </RadioGroup.Description>
                          </RadioGroup.Option>
                          )
                        })}
                      </div>
                    </RadioGroup>
                  )
                )}
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className='w-full px-8 h-16 bg-white'>
          <div className='h-px w-full bg-zinc-200' />
          <div className='w-full h-full flex justify-end items-center'>
            <div className='w-full flex gap-6 items-center'>
              <p className='font-medium whitespace-nowrap'>
                {formatPrice(
                  (BASE_PRICE + options.finish.price + options.material.price) /
                    100
                )}
              </p>
              <Button
                isLoading={isPending}
                disabled={isPending}
                loadingText={t.design.saving}
                onClick={() =>
                  saveConfig({
                    configId,
                    color: options.color.value,
                    customColorHex: adaptedHex,
                    finish: options.finish.value,
                    material: options.material.value,
                    model: options.model.value,
                  })
                }
                size='sm'
                className='w-full'>
                {t.design.continue}
                <ArrowRight className='h-4 w-4 ml-1.5 inline' />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DesignConfigurator
