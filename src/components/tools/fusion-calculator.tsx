'use client'

import type { NationalPokemon, PokemonDetail } from '@/services/pokemon'
import { ArrowsLeftRightIcon, DnaIcon, InfoIcon, MagnifyingGlassIcon, PlusIcon, SpinnerGapIcon, XIcon } from '@phosphor-icons/react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import * as React from 'react'
import { PokemonSprite } from '@/components/pokedex-list'
import { Input as UiInput } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { usePokemonDetail } from '@/hooks/use-pokemon-queries'
import { translateText } from '@/lib/chinese'
import { STATS_COLORS } from '@/lib/constants'
import { getStatName } from '@/lib/pokemon-helpers'
import { getDefensiveGroups } from '@/lib/type-chart'
import { cn, getLocalizedPath } from '@/lib/utils'
import { TypeBadge } from '../type-badge'

type FusionSlot = 'head' | 'body'

type StatKey = 'hp' | 'attack' | 'defense' | 'sp_attack' | 'sp_defense' | 'speed'

const STAT_KEYS: StatKey[] = ['hp', 'attack', 'defense', 'sp_attack', 'sp_defense', 'speed']

// 头部宝可梦占 2/3 的种族值
const HEAD_DOMINANT_STATS = new Set<StatKey>(['hp', 'sp_attack', 'sp_defense'])

interface FusionAbility {
  name: string
  is_hidden: boolean
  info?: string
}

interface ResolvedSide {
  types: string[]
  stats: Record<StatKey, number>
  abilities: FusionAbility[]
}

function sameTypes(a: string[], b: string[]) {
  return a.length === b.length && a.every((type, index) => type === b[index])
}

/** 将全国图鉴条目对应到详情中的具体形态与种族值（支持地区形态） */
function resolveSide(detail: PokemonDetail, pokemon: NationalPokemon): ResolvedSide | null {
  const forms = detail.forms || []
  if (forms.length === 0)
    return null

  let form = forms[0]
  let statsEntry = detail.stats?.[0]

  const regionMatch = pokemon.name.match(/-(阿罗拉|伽勒尔|洗翠|帕底亚)/)
  if (regionMatch) {
    const region = regionMatch[1]
    const regionalForms = forms.filter(f => f.name.includes(region))
    form = regionalForms.find(f => sameTypes(f.types, pokemon.types)) || regionalForms[0] || form
    statsEntry = detail.stats?.find(s => s.form.includes(region)) || statsEntry
  }

  const rawStats = statsEntry?.data
  const stats = {} as Record<StatKey, number>
  STAT_KEYS.forEach((key) => {
    stats[key] = parseInt(rawStats?.[key] ?? '0', 10) || 0
  })

  return {
    types: form.types,
    stats,
    abilities: form.abilities || [],
  }
}

/** 头部提供第一属性，身体提供最后一种属性；属性相同时合并为单属性 */
function fuseTypes(headTypes: string[], bodyTypes: string[]) {
  const headType = headTypes[0]
  const bodyType = bodyTypes[bodyTypes.length - 1]

  if (!headType)
    return bodyType ? [bodyType] : []
  if (!bodyType || bodyType === headType)
    return [headType]
  return [headType, bodyType]
}

interface SlotStatsProps {
  side: ResolvedSide | null
  isLoading: boolean
  locale: string
}

/** 已选宝可梦的种族值面板 */
function SlotStats({ side, isLoading, locale }: SlotStatsProps) {
  if (!side) {
    if (isLoading) {
      return (
        <div className="mt-3 rounded-2xl border border-zinc-100 dark:border-zinc-900 bg-zinc-50/60 dark:bg-zinc-900/30 p-3.5 flex items-center justify-center gap-2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
          <SpinnerGapIcon className="w-3.5 h-3.5 animate-spin" />
          {translateText('正在加载种族值...', locale)}
        </div>
      )
    }

    return (
      <div className="mt-3 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 p-3.5 text-center text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
        {translateText('无法加载该宝可梦的种族值', locale)}
      </div>
    )
  }

  const total = STAT_KEYS.reduce((sum, key) => sum + side.stats[key], 0)

  return (
    <div className="mt-3 rounded-2xl border border-zinc-100 dark:border-zinc-900 bg-zinc-50/60 dark:bg-zinc-900/30 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
          {translateText('种族值', locale)}
        </span>
        <span className="text-[11px] font-bold text-zinc-400 dark:text-zinc-500">
          {translateText('总和', locale)}
          {' '}
          <span className="font-mono font-black text-sm text-zinc-900 dark:text-zinc-100">
            {total}
          </span>
        </span>
      </div>
      <div className="space-y-2">
        {STAT_KEYS.map((key) => {
          const value = side.stats[key]
          const percent = Math.min(100, (value / 255) * 100)
          return (
            <div key={key} className="flex items-center gap-2.5 text-xs">
              <span className="w-10 shrink-0 font-semibold text-zinc-550 dark:text-zinc-400">
                {getStatName(key, locale)}
              </span>
              <span className="w-7 shrink-0 font-mono font-bold text-right text-zinc-900 dark:text-zinc-100">
                {value}
              </span>
              <div className="flex-1 h-2 rounded-full bg-zinc-200/60 dark:bg-zinc-800/80 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${percent}%`, backgroundColor: STATS_COLORS[key] }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface FusionCalculatorProps {
  pokemonList: NationalPokemon[]
}

export function FusionCalculator({ pokemonList }: FusionCalculatorProps) {
  const locale = useLocale()
  const [head, setHead] = React.useState<NationalPokemon | null>(null)
  const [body, setBody] = React.useState<NationalPokemon | null>(null)
  const [pickerSlot, setPickerSlot] = React.useState<FusionSlot | null>(null)
  const [searchQuery, setSearchQuery] = React.useState('')

  const headDetailQuery = usePokemonDetail(head?.name ?? '')
  const bodyDetailQuery = usePokemonDetail(body?.name ?? '')

  const filteredPokemons = React.useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q)
      return pokemonList.slice(0, 50)
    return pokemonList.filter(pk => pk.id.includes(q) || pk.name.toLowerCase().includes(q))
  }, [pokemonList, searchQuery])

  const headSide = React.useMemo(() => {
    if (!head || !headDetailQuery.data)
      return null
    return resolveSide(headDetailQuery.data, head)
  }, [head, headDetailQuery.data])

  const bodySide = React.useMemo(() => {
    if (!body || !bodyDetailQuery.data)
      return null
    return resolveSide(bodyDetailQuery.data, body)
  }, [body, bodyDetailQuery.data])

  const fusion = React.useMemo(() => {
    if (!headSide || !bodySide)
      return null

    const types = fuseTypes(headSide.types, bodySide.types)

    const stats = STAT_KEYS.map((key) => {
      const headVal = headSide.stats[key]
      const bodyVal = bodySide.stats[key]
      const weighted = HEAD_DOMINANT_STATS.has(key)
        ? headVal * 2 + bodyVal
        : headVal + bodyVal * 2
      return {
        key,
        value: Math.floor(weighted / 3),
        color: STATS_COLORS[key],
      }
    })

    const total = stats.reduce((sum, stat) => sum + stat.value, 0)

    const abilityMap = new Map<string, FusionAbility>()
    ;[...headSide.abilities, ...bodySide.abilities].forEach((ability) => {
      if (!abilityMap.has(ability.name))
        abilityMap.set(ability.name, ability)
    })

    return {
      types,
      stats,
      total,
      abilities: Array.from(abilityMap.values()),
    }
  }, [headSide, bodySide])

  const effectivenessGroups = React.useMemo(() => {
    if (!fusion)
      return null
    return getDefensiveGroups(fusion.types)
  }, [fusion])

  const closePicker = () => {
    setPickerSlot(null)
    setSearchQuery('')
  }

  const handleSelectPokemon = (pk: NationalPokemon) => {
    if (pickerSlot === 'head')
      setHead(pk)
    else if (pickerSlot === 'body')
      setBody(pk)
    closePicker()
  }

  const handleSwap = () => {
    setHead(body)
    setBody(head)
  }

  const renderSlot = (slot: FusionSlot, pokemon: NationalPokemon | null, side: ResolvedSide | null, isLoading: boolean) => {
    if (!pokemon) {
      return (
        <button
          type="button"
          onClick={() => setPickerSlot(slot)}
          className="w-full min-h-[112px] rounded-2xl border-2 border-dashed border-sky-200 dark:border-sky-900/60 bg-sky-50/20 dark:bg-sky-950/10 flex flex-col items-center justify-center gap-1.5 text-zinc-400 dark:text-zinc-500 hover:border-sky-300 dark:hover:border-sky-800 hover:text-zinc-600 dark:hover:text-zinc-300 transition-all cursor-pointer"
        >
          <PlusIcon className="w-5 h-5" />
          <span className="text-xs font-bold">
            {translateText(slot === 'head' ? '选择头部宝可梦' : '选择身体宝可梦', locale)}
          </span>
        </button>
      )
    }

    return (
      <>
        <div className="rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 p-3.5 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/40 dark:border-zinc-800/40 flex items-center justify-center shrink-0 shadow-inner">
            <PokemonSprite icon={pokemon.icon} size={40} />
          </div>
          <div className="flex-1 min-w-0">
            <span className="font-mono text-[9px] font-bold text-zinc-400">
              No.
              {pokemon.id}
            </span>
            <h4 className="min-w-0">
              <Link
                prefetch={false}
                href={getLocalizedPath(`/pokemon/${encodeURIComponent(translateText(pokemon.name, locale))}`, locale)}
                className="font-extrabold text-sm text-zinc-900 dark:text-zinc-50 hover:text-red-500 dark:hover:text-red-400 transition-colors inline-flex items-center gap-1.5 max-w-full"
              >
                <span className="truncate">{translateText(pokemon.name, locale)}</span>
                <InfoIcon className="w-3.5 h-3.5 opacity-60 shrink-0" />
              </Link>
            </h4>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {pokemon.types.map(type => (
                <TypeBadge key={type} type={type} className="px-2.5 py-0.5 rounded-md text-[10px]" />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPickerSlot(slot)}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-50 transition-colors shadow-sm shrink-0 cursor-pointer"
          >
            {translateText('更换', locale)}
          </button>
        </div>
        <SlotStats side={side} isLoading={isLoading} locale={locale} />
      </>
    )
  }

  const isLoadingDetail = (!!head && headDetailQuery.isLoading) || (!!body && bodyDetailQuery.isLoading)

  return (
    <div className="space-y-6">
      {/* 头部与身体宝可梦选择 */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 md:gap-4">
        <div className="flex-1 rounded-3xl border border-zinc-200/50 dark:border-zinc-800/50 bg-white dark:bg-zinc-950 p-4 md:p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="font-extrabold text-sm text-zinc-900 dark:text-zinc-50">
              {translateText('头部宝可梦', locale)}
            </h3>
            <p className="text-[11px] md:text-xs text-zinc-400 dark:text-zinc-500 mt-1 font-medium">
              {translateText('提供 HP、特攻、特防的主要种族值及第一属性。', locale)}
            </p>
          </div>
          {renderSlot('head', head, headSide, !!head && headDetailQuery.isLoading)}
        </div>

        <button
          type="button"
          onClick={handleSwap}
          title={translateText('交换头部与身体', locale)}
          aria-label={translateText('交换头部与身体', locale)}
          className="self-center w-10 h-10 rounded-full bg-white dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800/70 shadow-sm flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:shadow-md active:scale-95 transition-all shrink-0 cursor-pointer"
        >
          <ArrowsLeftRightIcon className="w-4 h-4" />
        </button>

        <div className="flex-1 rounded-3xl border border-zinc-200/50 dark:border-zinc-800/50 bg-white dark:bg-zinc-950 p-4 md:p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="font-extrabold text-sm text-zinc-900 dark:text-zinc-50">
              {translateText('身体宝可梦', locale)}
            </h3>
            <p className="text-[11px] md:text-xs text-zinc-400 dark:text-zinc-500 mt-1 font-medium">
              {translateText('提供攻击、防御、速度的主要种族值及最后一种属性。', locale)}
            </p>
          </div>
          {renderSlot('body', body, bodySide, !!body && bodyDetailQuery.isLoading)}
        </div>
      </div>

      {/* 融合结果 */}
      {!head || !body
        ? (
            <div className="rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-950/60 p-12 flex flex-col items-center justify-center gap-3 text-center">
              <DnaIcon className="w-10 h-10 text-zinc-300 dark:text-zinc-700" weight="duotone" />
              <p className="text-sm font-semibold text-zinc-400 dark:text-zinc-500">
                {translateText('请分别选择头部和身体宝可梦以查看融合结果', locale)}
              </p>
            </div>
          )
        : !fusion && isLoadingDetail
            ? (
                <div className="rounded-3xl border border-zinc-200/50 dark:border-zinc-800/50 bg-white dark:bg-zinc-950 p-12 flex flex-col items-center justify-center gap-3 text-center shadow-sm">
                  <SpinnerGapIcon className="w-8 h-8 text-zinc-400 animate-spin" />
                  <p className="text-sm font-semibold text-zinc-400 dark:text-zinc-500">
                    {translateText('正在计算融合结果...', locale)}
                  </p>
                </div>
              )
            : !fusion
                ? (
                    <div className="rounded-3xl border border-zinc-200/50 dark:border-zinc-800/50 bg-white dark:bg-zinc-950 p-12 flex flex-col items-center justify-center gap-3 text-center shadow-sm">
                      <p className="text-sm font-semibold text-zinc-400 dark:text-zinc-500">
                        {translateText('无法加载所选宝可梦的数据，请尝试重新选择。', locale)}
                      </p>
                    </div>
                  )
                : (
                    <div className="bg-white dark:bg-zinc-950 rounded-3xl border border-zinc-200/50 dark:border-zinc-800/50 p-4 md:p-6 shadow-sm space-y-5 animate-in fade-in duration-200">
                      <div className="flex flex-wrap items-center gap-2">
                        {fusion.types.map(type => (
                          <TypeBadge key={type} type={type} className="px-3.5 py-1 rounded-full text-xs" />
                        ))}
                      </div>

                      {/* 基础种族值 */}
                      <div className="bg-white dark:bg-zinc-950 p-4 md:p-5 rounded-2xl border border-zinc-200/50 dark:border-zinc-800/50 shadow-sm space-y-4">
                        <h3 className="font-bold text-base tracking-tight border-b border-zinc-100 dark:border-zinc-900 pb-2">
                          {translateText('基础种族值', locale)}
                        </h3>
                        <div className="space-y-3.5 max-w-2xl">
                          {fusion.stats.map((stat) => {
                            const percent = Math.min(100, (stat.value / 255) * 100)
                            return (
                              <div key={stat.key} className="flex items-center gap-3 text-sm">
                                <span className="w-14 font-semibold text-zinc-550 dark:text-zinc-400">
                                  {getStatName(stat.key, locale)}
                                </span>
                                <span className="w-8 font-mono font-bold text-right text-zinc-900 dark:text-zinc-100">
                                  {stat.value}
                                </span>
                                <div className="flex-1 h-3 rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden shadow-inner border border-zinc-200/20 dark:border-zinc-800/20">
                                  <div
                                    className="h-full rounded-full transition-all duration-500 ease-out"
                                    style={{ width: `${percent}%`, backgroundColor: stat.color }}
                                  />
                                </div>
                              </div>
                            )
                          })}

                          <div className="flex items-center gap-3 pt-3.5 border-t border-zinc-100 dark:border-zinc-900 text-sm">
                            <span className="w-14 font-bold text-zinc-800 dark:text-zinc-200">
                              {translateText('总和', locale)}
                            </span>
                            <span className="w-8 font-mono font-black text-right text-zinc-950 dark:text-zinc-50 text-base">
                              {fusion.total}
                            </span>
                            <div className="flex-1 text-[11px] font-bold text-zinc-400 dark:text-zinc-500 text-right pr-2">
                              {translateText('满分为 1530 (理论上限)', locale)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 属性相性 */}
                      <div className="bg-white dark:bg-zinc-950 p-4 md:p-5 rounded-2xl border border-zinc-200/50 dark:border-zinc-800/50 shadow-sm space-y-4">
                        <div className="flex flex-col gap-1 border-b border-zinc-100 dark:border-zinc-900 pb-2">
                          <h3 className="font-bold text-base tracking-tight">
                            {translateText('属性相性', locale)}
                          </h3>
                          <p className="text-xs text-zinc-400 dark:text-zinc-500 font-medium">
                            {translateText('显示该融合宝可梦防守时，遭受不同属性攻击的伤害倍数', locale)}
                          </p>
                        </div>

                        <div className="space-y-4">
                          {[
                            { label: '4 倍伤害 (极度致命)', multiplier: '4', color: 'bg-red-500/10 border-red-500/25 text-red-500 dark:text-red-400' },
                            { label: '2 倍伤害 (弱点克制)', multiplier: '2', color: 'bg-orange-500/10 border-orange-500/25 text-orange-500 dark:text-orange-400' },
                            { label: '1 倍伤害 (一般效果)', multiplier: '1', color: 'bg-zinc-50/50 border-zinc-100 dark:border-zinc-900 text-zinc-500 dark:text-zinc-400' },
                            { label: '0.5 倍伤害 (微弱抵抗)', multiplier: '0.5', color: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500 dark:text-emerald-400' },
                            { label: '0.25 倍伤害 (极强抵抗)', multiplier: '0.25', color: 'bg-teal-500/10 border-teal-500/25 text-teal-500 dark:text-teal-400' },
                            { label: '0 倍伤害 (免受伤害/免疫)', multiplier: '0', color: 'bg-zinc-500/10 border-zinc-500/25 text-zinc-500 dark:text-zinc-400' },
                          ].map((group) => {
                            const list = effectivenessGroups?.[group.multiplier] ?? []
                            if (list.length === 0 && group.multiplier !== '1')
                              return null

                            return (
                              <div
                                key={group.multiplier}
                                className={cn(
                                  'p-4 rounded-2xl border flex flex-col md:flex-row md:items-center gap-3.5 transition-all duration-200 shadow-sm',
                                  group.color,
                                )}
                              >
                                <span className="font-black text-xs md:text-sm tracking-tight w-40 shrink-0">
                                  {translateText(group.label, locale)}
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  {list.length > 0
                                    ? list.map(type => (
                                        <TypeBadge key={type} type={type} className="px-3 py-1 rounded-full" />
                                      ))
                                    : (
                                        <span className="text-zinc-400 text-xs font-bold">-</span>
                                      )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* 融合特性 */}
                      <div className="bg-white dark:bg-zinc-950 p-4 md:p-5 rounded-2xl border border-zinc-200/50 dark:border-zinc-800/50 shadow-sm space-y-4">
                        <div className="flex flex-col gap-1 border-b border-zinc-100 dark:border-zinc-900 pb-2">
                          <h3 className="font-bold text-base tracking-tight">
                            {translateText('融合特性', locale)}
                          </h3>
                          <p className="text-xs text-zinc-400 dark:text-zinc-500 font-medium">
                            {translateText('融合后继承头部与身体宝可梦的全部特性', locale)}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {fusion.abilities.map(ability => (
                            <div
                              key={ability.name}
                              className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-100 dark:border-zinc-900/50 shadow-sm space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                {ability.name === '未知'
                                  ? (
                                      <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
                                        {translateText(ability.name, locale)}
                                      </span>
                                    )
                                  : (
                                      <Link
                                        prefetch={false}
                                        href={getLocalizedPath(`/abilities/${encodeURIComponent(ability.name)}`, locale)}
                                        className="font-bold text-sm text-zinc-900 dark:text-zinc-100 hover:text-red-500 dark:hover:text-red-400 transition-colors flex items-center gap-1.5 min-w-0"
                                      >
                                        <span className="truncate">{translateText(ability.name, locale)}</span>
                                        <InfoIcon className="w-3.5 h-3.5 opacity-60 shrink-0" />
                                      </Link>
                                    )}
                                {ability.is_hidden && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                                    {translateText('隐藏特性', locale)}
                                  </span>
                                )}
                              </div>
                              {ability.info && (
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-medium">
                                  {translateText(ability.info, locale)}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

      {/* 宝可梦选择弹窗 */}
      {pickerSlot !== null && (
        <div
          className="fixed inset-0 bg-zinc-950/40 dark:bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={closePicker}
        >
          <div
            className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-md max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4.5 border-b border-zinc-200/50 dark:border-zinc-800/50 flex justify-between items-center bg-zinc-50/20 dark:bg-zinc-900/10">
              <h3 className="font-extrabold text-sm text-zinc-900 dark:text-zinc-50">
                {translateText(pickerSlot === 'head' ? '选择头部宝可梦' : '选择身体宝可梦', locale)}
              </h3>
              <button
                type="button"
                onClick={closePicker}
                className="p-1.5 rounded-xl hover:bg-zinc-150 dark:hover:bg-zinc-900 text-zinc-400 hover:text-zinc-650 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {/* 搜索框 */}
            <div className="p-4 border-b border-zinc-150/40 dark:border-zinc-900 bg-white dark:bg-zinc-950 relative">
              <MagnifyingGlassIcon className="absolute left-7 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <UiInput
                type="text"
                placeholder={translateText('搜索名称/编号...', locale)}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 pr-8 rounded-xl text-sm border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 focus-visible:ring-1 focus-visible:ring-zinc-400"
                autoFocus
              />
            </div>

            {/* 列表 */}
            <ScrollArea className="h-[50vh] p-2">
              <div className="space-y-1">
                {filteredPokemons.map(pk => (
                  <div
                    key={`${pk.id}-${pk.name}`}
                    onClick={() => handleSelectPokemon(pk)}
                    className="flex items-center justify-between p-2.5 rounded-2xl cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-all border border-transparent hover:border-zinc-150 dark:hover:border-zinc-850 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/40 dark:border-zinc-800/40 flex items-center justify-center shadow-inner shrink-0">
                        <PokemonSprite icon={pk.icon} size={32} />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-xs text-zinc-900 dark:text-zinc-50 group-hover:text-red-500 transition-colors truncate">
                          {translateText(pk.name, locale)}
                        </h4>
                        <span className="font-mono text-[9px] text-zinc-450 dark:text-zinc-500">
                          #
                          {pk.id}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-1 shrink-0 ml-2">
                      {pk.types.map(type => (
                        <TypeBadge key={type} type={type} className="px-2 py-0.5 rounded text-[9px]" />
                      ))}
                    </div>
                  </div>
                ))}

                {filteredPokemons.length === 0 && (
                  <div className="text-center py-8 text-zinc-400 dark:text-zinc-500 text-xs">
                    {translateText('未找到匹配的宝可梦', locale)}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      )}
    </div>
  )
}
