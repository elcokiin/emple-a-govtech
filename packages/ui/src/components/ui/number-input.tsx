import type { ComponentProps } from "react";
import {
  NumberInput as NumberInputPrimitive,
  NumberInputControl as NumberInputControlPrimitive,
  NumberInputDecrement as NumberInputDecrementPrimitive,
  NumberInputGroup as NumberInputGroupPrimitive,
  NumberInputIncrement as NumberInputIncrementPrimitive,
} from "@ui-sdk/react/number-input";
import { cn } from "cn";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";

/** The root: it owns `value`, `min`, `max` and `step`; it draws nothing by itself. */
const NumberInput = NumberInputPrimitive;

/** The bordered box that holds the field and its two step buttons. */
function NumberInputGroup({
  className,
  ...props
}: ComponentProps<typeof NumberInputGroupPrimitive>) {
  return (
    <NumberInputGroupPrimitive
      data-slot="number-input-group"
      className={cn(
        "grid h-12 w-full min-w-0 grid-cols-[minmax(0,1fr)_2.25rem] grid-rows-2 overflow-hidden rounded-xl border-2 border-input bg-background shadow-xs transition-colors hover:border-control focus-within:border-control has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring data-disabled:cursor-not-allowed data-disabled:border-border data-disabled:bg-sunken",
        className,
      )}
      {...props}
    />
  );
}

function NumberInputControl({
  className,
  ...props
}: ComponentProps<typeof NumberInputControlPrimitive>) {
  return (
    <NumberInputControlPrimitive
      data-slot="number-input-control"
      className={cn(
        "col-start-1 row-span-2 row-start-1 h-full w-full min-w-0 bg-transparent px-3.5 text-base tabular-nums text-foreground outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed disabled:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

function NumberInputIncrement({
  className,
  children,
  ...props
}: ComponentProps<typeof NumberInputIncrementPrimitive>) {
  return (
    <NumberInputIncrementPrimitive
      data-slot="number-input-increment"
      className={cn(
        "col-start-2 row-start-1 cursor-pointer text-muted-foreground transition-colors hover:bg-sunken hover:text-foreground disabled:cursor-not-allowed disabled:text-muted-foreground/50",
        className,
      )}
      {...props}
    >
      {children ?? <ChevronUpIcon aria-hidden="true" className="mx-auto size-4" />}
    </NumberInputIncrementPrimitive>
  );
}

function NumberInputDecrement({
  className,
  children,
  ...props
}: ComponentProps<typeof NumberInputDecrementPrimitive>) {
  return (
    <NumberInputDecrementPrimitive
      data-slot="number-input-decrement"
      className={cn(
        "col-start-2 row-start-2 cursor-pointer border-t-2 border-input text-muted-foreground transition-colors hover:bg-sunken hover:text-foreground disabled:cursor-not-allowed disabled:text-muted-foreground/50",
        className,
      )}
      {...props}
    >
      {children ?? <ChevronDownIcon aria-hidden="true" className="mx-auto size-4" />}
    </NumberInputDecrementPrimitive>
  );
}

/** The field and both step buttons, for the common case of one number with a range. */
function NumberField({
  id,
  value,
  onValueChange,
  min,
  max,
  step,
  placeholder,
  disabled = false,
  className,
}: {
  readonly id?: string;
  readonly value: number | null;
  readonly onValueChange: (value: number | null) => void;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}) {
  return (
    <NumberInput
      value={value}
      onValueChange={(next) => onValueChange(next)}
      {...(min !== undefined ? { min } : {})}
      {...(max !== undefined ? { max } : {})}
      {...(step !== undefined ? { step } : {})}
      disabled={disabled}
    >
      <NumberInputGroup {...(className !== undefined ? { className } : {})}>
        <NumberInputControl {...(id !== undefined ? { id } : {})} placeholder={placeholder} />
        <NumberInputIncrement />
        <NumberInputDecrement />
      </NumberInputGroup>
    </NumberInput>
  );
}

export {
  NumberField,
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
};
