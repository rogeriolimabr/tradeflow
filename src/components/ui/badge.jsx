import { Slot as SlotPrimitive } from 'radix-ui';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow] overflow-hidden',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive text-white',
        outline: 'text-foreground',
        verde: 'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        azul: 'border-transparent bg-sky-500/15 text-sky-700 dark:text-sky-300',
        amarelo: 'border-transparent bg-yellow-400/25 text-yellow-800 dark:text-yellow-200',
        vermelho: 'border-transparent bg-red-500/15 text-red-700 dark:text-red-300',
        roxo: 'border-transparent bg-violet-500/15 text-violet-700 dark:text-violet-300',
        cinza: 'border-transparent bg-muted text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

function Badge({ className, variant, asChild = false, ...props }) {
  const Comp = asChild ? SlotPrimitive.Slot : 'span';
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
