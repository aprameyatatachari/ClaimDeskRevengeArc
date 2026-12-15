import type { Ref } from 'react'
import { CLAIM_TYPE_LABELS } from '@claimdesk/shared/format'
import { Search, X } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

import type { QueueQuery } from '../types'

const ANY = 'any'
const STATUSES = [
  'DOCS_PENDING',
  'AWAITING_GARAGE_QUOTE',
  'MANUAL_REVIEW',
  'SENIOR_REVIEW',
  'CUSTOMER_CONFIRMATION_PENDING',
  'REJECT_RECOMMENDED',
  'FAST_TRACK_APPROVED',
  'APPROVED',
  'SETTLED',
  'REJECTED',
  'AUTO_CLOSED',
  'WITHDRAWN',
]
const FLAGS = [
  'EARLY_CLAIM',
  'LATE_INTIMATION',
  'DUPLICATE_SUSPECTED',
  'TOTAL_LOSS_CANDIDATE',
  'HIGH_VALUE',
  'ZERO_DEP_EXHAUSTED',
  'NCB_ADVISORY',
  'POLICY_INACTIVE',
  'EXCLUSION',
]
const SORTS = [
  { value: 'status_updated_at', label: 'Time in status' },
  { value: 'reported_at', label: 'Reported' },
  { value: 'incident_date', label: 'Incident date' },
  { value: 'estimated_payable_inr', label: 'Estimated payout' },
]

type Props = {
  query: QueueQuery
  onChange: (changes: Partial<QueueQuery>) => void
  searchRef: Ref<HTMLInputElement>
}

type FilterProps = {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}

function FilterSelect({ label, value, options, onChange }: FilterProps) {
  return (
    <Select value={value || ANY} onValueChange={(next) => onChange(next === ANY ? '' : next)}>
      <SelectTrigger aria-label={label} className="border-ink h-9 min-w-36 text-sm" size="default">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{label}: any</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Search plus filters. "/" focuses the search box from anywhere on the queue. */
export function QueueFilters({ query, onChange, searchRef }: Props) {
  const hasFilters = Boolean(
    query.q || query.status || query.claimType || query.flag || query.network,
  )
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="text-graphite pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
        />
        <Input
          ref={searchRef}
          type="search"
          aria-label="Search claims"
          placeholder="Claim, policy, name or reg no   /"
          value={query.q}
          onChange={(event) => onChange({ q: event.target.value })}
          className="border-ink h-9 w-72 pl-8 text-sm"
        />
      </div>
      <FilterSelect
        label="Status"
        value={query.status}
        options={STATUSES.map((s) => ({ value: s, label: s }))}
        onChange={(status) => onChange({ status })}
      />
      <FilterSelect
        label="Type"
        value={query.claimType}
        options={Object.entries(CLAIM_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
        onChange={(claimType) => onChange({ claimType })}
      />
      <FilterSelect
        label="Flag"
        value={query.flag}
        options={FLAGS.map((f) => ({ value: f, label: f }))}
        onChange={(flag) => onChange({ flag })}
      />
      <FilterSelect
        label="Garage"
        value={query.network}
        options={[
          { value: 'true', label: 'Network (cashless)' },
          { value: 'false', label: 'Non-network' },
        ]}
        onChange={(network) => onChange({ network: network as QueueQuery['network'] })}
      />
      <div className="ml-auto flex items-center gap-2">
        <FilterSelect
          label="Sort"
          value={query.sort}
          options={SORTS}
          onChange={(sort) =>
            onChange({ sort: (sort || 'status_updated_at') as QueueQuery['sort'] })
          }
        />
        <Button
          variant="outline"
          size="sm"
          className="border-ink h-9"
          onClick={() => onChange({ order: query.order === 'asc' ? 'desc' : 'asc' })}
        >
          {query.order === 'asc' ? 'Oldest first' : 'Newest first'}
        </Button>
        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-9"
            onClick={() => onChange({ q: '', status: '', claimType: '', flag: '', network: '' })}
          >
            <X aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  )
}
