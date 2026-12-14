import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { formatDate } from '@claimdesk/shared/format'

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/shared/ui/chart'

import type { Analytics } from '../types'

const CONFIG = { claims: { label: 'Claims filed', color: 'var(--ink)' } } satisfies ChartConfig

/** Claims filed per day over the last 30 days. One series: no legend, hover for the exact day. */
export function IntakeChart({ intake }: { intake: Analytics['intake'] }) {
  const total = intake.reduce((sum, day) => sum + day.claims, 0)
  return (
    <figure>
      <ChartContainer config={CONFIG} className="aspect-auto h-44 w-full">
        <BarChart
          data={intake}
          margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
          barCategoryGap={2}
        >
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            interval={6}
            tickFormatter={(value: string) => formatDate(value).replace(/ \d{4}$/, '')}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={24} />
          <ChartTooltip
            cursor={{ fill: 'var(--paper-2)' }}
            content={<ChartTooltipContent labelFormatter={(value) => formatDate(String(value))} />}
          />
          <Bar dataKey="claims" fill="var(--color-claims)" radius={0} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
      <figcaption className="sr-only">
        {total} claims filed in the last 30 days.{' '}
        {intake
          .filter((day) => day.claims > 0)
          .map((day) => `${day.date}: ${day.claims}`)
          .join('; ')}
      </figcaption>
    </figure>
  )
}
