import type { PokemonDetail } from '@/services/pokemon'
import Link from 'next/link'
import * as React from 'react'
import { translateText } from '@/lib/chinese'
import { ASSET_URL } from '@/lib/constants'
import { cn, getLocalizedPath } from '@/lib/utils'

interface PokemonEvolutionProps {
  detail: PokemonDetail
  activeFormIndex: number
  setActiveFormIndex: (idx: number) => void
  locale: string
}

function buildEvolutionImageCandidates(
  image: string,
  stageName: string,
  formName: string | null | undefined,
  forms: PokemonDetail['forms'],
): string[] {
  const candidates: string[] = []
  const add = (dir: 'dream' | 'official', fileName?: string | null) => {
    if (fileName)
      candidates.push(`${ASSET_URL}/images/${dir}/${encodeURIComponent(fileName)}`)
  }

  add('dream', image)
  add('official', image)

  // 部分宝可梦（如岩狗狗）在数据源中的 *_Dream.png 图片缺失，
  // 但 official 目录下存在「编号-中文名[-形态].png」命名的图片。
  // 形态图优先级高于不带形态名的通用图，避免同编号不同形态串图。
  const idMatch = /^(\d+)/.exec(image)
  if (idMatch) {
    const id = idMatch[1].padStart(4, '0')
    if (formName) {
      const strippedContent = formName.replace(/[（(][^）)]*[）)]/g, '').trim()
      const withoutParens = formName.replace(/[（）()]/g, '').trim()
      add('official', `${id}-${stageName}-${formName}.png`)
      if (strippedContent)
        add('official', `${id}-${stageName}-${strippedContent}.png`)
      if (withoutParens && withoutParens !== strippedContent)
        add('official', `${id}-${stageName}-${withoutParens}.png`)
    }
    add('official', `${id}-${stageName}.png`)
  }

  const normalizedFormName = formName ? formName.replace(/[（(][^）)]*[）)]/g, '').trim() : ''
  const matchedForm = forms.find((form) => {
    if (formName) {
      return form.name === formName
        || form.name === normalizedFormName
        || (!!normalizedFormName && (form.name.includes(normalizedFormName) || normalizedFormName.includes(form.name)))
    }
    return form.name === stageName
  })
  if (matchedForm)
    add('official', matchedForm.image)

  return [...new Set(candidates)]
}

function EvolutionImage({
  image,
  name,
  formName,
  forms,
  alt,
  className,
}: {
  image: string
  name: string
  formName?: string | null
  forms: PokemonDetail['forms']
  alt: string
  className?: string
}) {
  const candidates = React.useMemo(
    () => buildEvolutionImageCandidates(image, name, formName, forms),
    [image, name, formName, forms],
  )
  const [candidateIndex, setCandidateIndex] = React.useState(0)
  const src = candidates[candidateIndex]

  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex items-center justify-center w-16 h-16 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xl font-bold text-zinc-400"
      >
        ?
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setCandidateIndex(index => index + 1)}
    />
  )
}

export function PokemonEvolution({
  detail,
  activeFormIndex,
  setActiveFormIndex,
  locale,
}: PokemonEvolutionProps) {
  return (
    <div className="bg-white dark:bg-zinc-950 p-4 md:p-5 rounded-2xl border border-zinc-200/50 dark:border-zinc-800/50 shadow-sm space-y-4">
      <h3 className="font-bold text-base tracking-tight">
        {translateText('进化链分支', locale)}
      </h3>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-max flex flex-col gap-4">
          {detail.evolution_chains.map((chain, chainIdx) => (
            <div key={chainIdx} className="flex flex-row items-center justify-start md:justify-center gap-4 py-4 relative">
              {chain.map((stage, stageIdx) => {
                const translatedStageName = translateText(stage.name, locale)
                const isCurrent = stage.name === detail.name_zh

                return (
                  <React.Fragment key={stage.name}>
                    {/* Evolution condition arrow */}
                    {stageIdx > 0 && (
                      <div className="flex flex-col items-center justify-center shrink-0 w-24 text-center my-2 md:my-0 select-none">
                        <span className="text-zinc-400 dark:text-zinc-650 text-lg">➔</span>
                        {stage.text && (
                          <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-900 px-2 py-0.5 rounded-full border border-zinc-200/30 dark:border-zinc-800/30 mt-1 max-w-[120px] truncate">
                            {translateText(stage.text, locale)}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Pokemon node card */}
                    <Link
                      prefetch={false}
                      href={getLocalizedPath(`/pokemon/${encodeURIComponent(translateText(stage.name, locale))}`, locale)}
                      className={cn(
                        'flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all duration-300 cursor-pointer shadow-sm select-none hover:scale-[1.03]',
                        isCurrent
                          ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-900/10 dark:border-zinc-100/10 ring-1 ring-zinc-900/5 dark:ring-zinc-100/5'
                          : 'bg-white dark:bg-zinc-950 border-zinc-150 dark:border-zinc-850 hover:border-zinc-300 dark:hover:border-zinc-700',
                      )}
                    >
                      <div className="relative w-20 h-20 flex items-center justify-center rounded-xl p-1 border border-zinc-100/30 dark:border-zinc-800/30">
                        <EvolutionImage
                          image={stage.image}
                          name={stage.name}
                          formName={stage.form_name}
                          forms={detail.forms}
                          alt={stage.name}
                          className="w-16 h-16 object-contain"
                        />
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate w-32">
                          {translatedStageName}
                        </p>
                        <p className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase mt-0.5">
                          {translateText(stage.stage, locale)}
                        </p>
                      </div>
                    </Link>
                  </React.Fragment>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* 超级进化 (Mega Evolution) */}
      {detail.mega_evolution && detail.mega_evolution.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-900/60">
          <h4 className="font-bold text-xs tracking-wider text-zinc-400 dark:text-zinc-500 uppercase">
            {translateText('超级进化', locale)}
          </h4>
          <div className="flex flex-wrap gap-4">
            {detail.mega_evolution.map((mega, idx) => {
              const matchedIdx = detail.forms.findIndex((f) => {
                const norm = (s: string) => s.toLowerCase().replace(/[\s._·★-]+/g, '').replace('极', '级').replace('ｘ', 'x').replace('ｙ', 'y')
                const fn = norm(f.name)
                const target = norm(mega.form_name)
                const targetAlt = norm(`${mega.name}${mega.form_name}`)
                return fn === target || fn === targetAlt || fn.includes(target) || target.includes(fn)
              })

              const isCurrent = matchedIdx !== -1 && activeFormIndex === matchedIdx

              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (matchedIdx !== -1)
                      setActiveFormIndex(matchedIdx)
                  }}
                  className={cn(
                    'flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all duration-300 cursor-pointer shadow-sm select-none hover:scale-[1.03]',
                    isCurrent
                      ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-900/10 dark:border-zinc-100/10 ring-1 ring-zinc-900/5 dark:ring-zinc-100/5'
                      : 'bg-white dark:bg-zinc-950 border-zinc-150 dark:border-zinc-850 hover:border-zinc-300 dark:hover:border-zinc-700',
                  )}
                >
                  <div className="relative w-20 h-20 flex items-center justify-center rounded-xl p-1 border border-zinc-100/30 dark:border-zinc-800/30">
                    <EvolutionImage
                      image={mega.image}
                      name={mega.name}
                      formName={mega.form_name}
                      forms={detail.forms}
                      alt={mega.form_name}
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate w-32">
                      {translateText(mega.form_name, locale)}
                    </p>
                    <p className="text-[10px] font-bold text-red-500 dark:text-red-400 uppercase mt-0.5">
                      {translateText('超级进化', locale)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 超级巨化 (Gigantamax) */}
      {detail.gigantamax_evolution && detail.gigantamax_evolution.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-900/60">
          <h4 className="font-bold text-xs tracking-wider text-zinc-400 dark:text-zinc-500 uppercase">
            {translateText('超级巨化', locale)}
          </h4>
          <div className="flex flex-wrap gap-4">
            {detail.gigantamax_evolution.map((gmax, idx) => {
              const matchedIdx = detail.forms.findIndex((f) => {
                const norm = (s: string) => s.toLowerCase().replace(/[\s._·★-]+/g, '').replace('极', '级')
                const fn = norm(f.name)
                const target = norm(gmax.form_name)
                const targetAlt = norm(`${gmax.name}${gmax.form_name}`)
                return fn === target || fn === targetAlt || fn.includes(target) || target.includes(fn)
              })

              const isCurrent = matchedIdx !== -1 && activeFormIndex === matchedIdx

              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (matchedIdx !== -1)
                      setActiveFormIndex(matchedIdx)
                  }}
                  className={cn(
                    'flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all duration-300 cursor-pointer shadow-sm select-none hover:scale-[1.03]',
                    isCurrent
                      ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-900/10 dark:border-zinc-100/10 ring-1 ring-zinc-900/5 dark:ring-zinc-100/5'
                      : 'bg-white dark:bg-zinc-950 border-zinc-150 dark:border-zinc-850 hover:border-zinc-300 dark:hover:border-zinc-700',
                  )}
                >
                  <div className="relative w-20 h-20 flex items-center justify-center rounded-xl p-1 border border-zinc-100/30 dark:border-zinc-800/30">
                    <EvolutionImage
                      image={gmax.image}
                      name={gmax.name}
                      formName={gmax.form_name}
                      forms={detail.forms}
                      alt={gmax.form_name}
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate w-32">
                      {translateText(gmax.form_name, locale)}
                    </p>
                    <p className="text-[10px] font-bold text-purple-500 dark:text-purple-400 uppercase mt-0.5">
                      {translateText('超级巨化', locale)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
