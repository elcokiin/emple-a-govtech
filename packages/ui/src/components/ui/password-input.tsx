import type { ComponentProps } from "react";
import {
  PasswordInput as PasswordInputPrimitive,
  PasswordInputControl,
  PasswordInputToggle,
  type PasswordInputOptions,
} from "@ui-sdk/react/password-input";
import { cn } from "cn";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { inputClassName } from "./input.tsx";

interface PasswordInputProps
  extends
    Omit<ComponentProps<typeof PasswordInputControl>, "render" | "children">,
    Pick<
      PasswordInputOptions,
      | "value"
      | "defaultValue"
      | "onValueChange"
      | "autoComplete"
      | "disabled"
      | "required"
      | "readOnly"
    > {
  readonly name?: string;
}

/**
 * Clave con el ojo para mostrarla u ocultarla. Guarda su propio estado de visibilidad y se
 * comporta como un campo nativo: `name`, `required` y el formulario siguen funcionando.
 */
function PasswordInput({
  name,
  value,
  defaultValue,
  onValueChange,
  autoComplete = "current-password",
  disabled = false,
  required = false,
  readOnly = false,
  className,
  ...control
}: PasswordInputProps) {
  return (
    <PasswordInputPrimitive
      data-slot="password-input"
      className="relative"
      autoComplete={autoComplete}
      disabled={disabled}
      required={required}
      readOnly={readOnly}
      {...(name === undefined ? {} : { name })}
      {...(value === undefined ? {} : { value })}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      {...(onValueChange === undefined ? {} : { onValueChange })}
    >
      <PasswordInputControl className={cn(inputClassName, "pr-12", className)} {...control} />
      <PasswordInputToggle
        aria-label="Mostrar u ocultar contraseña"
        className="focus-ring absolute top-1/2 right-1 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-sunken hover:text-foreground data-visible:text-foreground disabled:cursor-not-allowed disabled:text-muted-foreground/60 disabled:hover:bg-transparent"
      >
        {(state) =>
          state.visible ? (
            <EyeOffIcon aria-hidden="true" className="size-5" />
          ) : (
            <EyeIcon aria-hidden="true" className="size-5" />
          )
        }
      </PasswordInputToggle>
    </PasswordInputPrimitive>
  );
}

export { PasswordInput };
