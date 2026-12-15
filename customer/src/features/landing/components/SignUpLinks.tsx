import { Link } from 'react-router'

import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'

type Props = { inverted?: boolean }

/** The two ways in: open an account with a policy, or sign in to one. */
export function SignUpLinks({ inverted = false }: Props) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        asChild
        className={cn(
          'h-12 px-6 text-base font-bold',
          inverted && 'bg-paper text-ink hover:bg-paper-2',
        )}
      >
        <Link to="/sign-in?tab=register">Create your account</Link>
      </Button>
      <Button
        asChild
        variant="outline"
        className={cn(
          'h-12 px-6 text-base font-bold',
          inverted
            ? 'border-paper text-paper hover:bg-paper hover:text-ink bg-transparent'
            : 'border-ink',
        )}
      >
        <Link to="/sign-in">Sign in</Link>
      </Button>
    </div>
  )
}
