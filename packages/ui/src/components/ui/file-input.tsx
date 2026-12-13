import type { ComponentProps } from "react";
import {
  FileInputDropzone as FileInputDropzonePrimitive,
  FileInputItem as FileInputItemPrimitive,
  FileInputItemRemove as FileInputItemRemovePrimitive,
  FileInputList as FileInputListPrimitive,
  FileInput as FileInputPrimitive,
  FileInputTrigger as FileInputTriggerPrimitive,
  formatFileSize,
} from "@ui-sdk/react/file-input";
import { cn } from "cn";
import { FileTextIcon, UploadIcon, XIcon } from "lucide-react";

function FileInput({ className, ...props }: ComponentProps<typeof FileInputPrimitive>) {
  return (
    <FileInputPrimitive data-slot="file-input" className={cn("grid gap-3", className)} {...props} />
  );
}

function FileInputDropzone({
  className,
  ...props
}: ComponentProps<typeof FileInputDropzonePrimitive>) {
  return (
    <FileInputDropzonePrimitive
      data-slot="file-input-dropzone"
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-card/50 px-5 py-6 text-center transition-colors hover:border-control hover:bg-card data-dragging:border-primary data-dragging:bg-accent/50 data-disabled:cursor-not-allowed data-disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

function FileInputTrigger({
  className,
  ...props
}: ComponentProps<typeof FileInputTriggerPrimitive>) {
  return (
    <FileInputTriggerPrimitive
      data-slot="file-input-trigger"
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-control bg-background px-4 py-2 text-sm font-extrabold text-foreground transition-colors focus-ring hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

function FileInputList({ className, ...props }: ComponentProps<typeof FileInputListPrimitive>) {
  return (
    <FileInputListPrimitive
      data-slot="file-input-list"
      className={cn("grid gap-2", className)}
      {...props}
    />
  );
}

function FileInputItem({ className, ...props }: ComponentProps<typeof FileInputItemPrimitive>) {
  return (
    <FileInputItemPrimitive
      data-slot="file-input-item"
      className={cn(
        "flex items-center gap-3 rounded-xl border-2 border-border bg-background px-3.5 py-2.5 text-sm shadow-xs",
        className,
      )}
      {...props}
    />
  );
}

function FileInputItemRemove({
  className,
  ...props
}: ComponentProps<typeof FileInputItemRemovePrimitive>) {
  return (
    <FileInputItemRemovePrimitive
      data-slot="file-input-item-remove"
      aria-label="Quitar archivo"
      className={cn(
        "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors focus-ring hover:bg-sunken hover:text-foreground",
        className,
      )}
      {...props}
    >
      <XIcon aria-hidden="true" className="size-4" />
    </FileInputItemRemovePrimitive>
  );
}

/** Ready-to-use single-file dropzone built on `@ui-sdk/react/file-input`. */
function FileUploadField({
  id,
  file,
  accept,
  maxSizeBytes,
  placeholder = "Selecciona o arrastra un archivo aquí",
  hint,
  onFileChange,
  disabled = false,
}: {
  readonly id?: string;
  readonly file: File | null;
  readonly accept?: ReadonlyArray<string>;
  readonly maxSizeBytes?: number;
  readonly placeholder?: string;
  readonly hint?: string;
  readonly onFileChange: (file: File | null) => void;
  readonly disabled?: boolean;
}) {
  return (
    <FileInput
      value={file === null ? [] : [file]}
      onValueChange={(files) => onFileChange(files[0] ?? null)}
      maxFiles={1}
      disabled={disabled}
      {...(accept !== undefined && accept.length > 0 ? { accept: [...accept] } : {})}
      {...(maxSizeBytes !== undefined ? { maxSize: maxSizeBytes } : {})}
    >
      <FileInputDropzone>
        <span className="grid size-11 place-items-center rounded-full bg-sunken text-foreground">
          <UploadIcon aria-hidden="true" className="size-5" />
        </span>
        <div className="grid gap-0.5">
          <p className="text-sm font-bold text-foreground">{placeholder}</p>
          {hint === undefined ? null : <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        <FileInputTrigger id={id}>
          {file === null ? "Elegir archivo" : "Cambiar archivo"}
        </FileInputTrigger>
      </FileInputDropzone>
      {file === null ? null : (
        <FileInputList>
          <FileInputItem file={file}>
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-good text-good-foreground">
              <FileTextIcon aria-hidden="true" className="size-4" />
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5">
              <span className="truncate font-bold text-foreground">{file.name}</span>
              <span className="text-xs text-muted-foreground">{formatFileSize(file.size)}</span>
            </div>
            <FileInputItemRemove file={file} />
          </FileInputItem>
        </FileInputList>
      )}
    </FileInput>
  );
}

export {
  FileInput,
  FileInputDropzone,
  FileInputItem,
  FileInputItemRemove,
  FileInputList,
  FileInputTrigger,
  FileUploadField,
  formatFileSize,
};
