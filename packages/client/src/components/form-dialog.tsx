import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  onConfirm: () => void;
  confirmLabel: ReactNode;
  cancelLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  contentClassName?: string;
  asForm?: boolean;
}

export function FormDialog({
  open,
  onClose,
  title,
  description,
  children,
  onConfirm,
  confirmLabel,
  cancelLabel = "Cancel",
  loading = false,
  disabled = false,
  destructive = false,
  contentClassName,
  asForm = false,
}: FormDialogProps) {
  const fields = <DialogBody className="space-y-4">{children}</DialogBody>;
  const footer = (
    <DialogFooter>
      <Button
        type="button"
        variant="outline"
        onClick={onClose}
        disabled={loading}
      >
        {cancelLabel}
      </Button>
      <Button
        type={asForm ? "submit" : "button"}
        variant={destructive ? "destructive" : "default"}
        onClick={asForm ? undefined : onConfirm}
        disabled={disabled}
        loading={loading}
      >
        {confirmLabel}
      </Button>
    </DialogFooter>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent
        className={cn(
          "sm:max-w-md",
          destructive && "border-destructive",
          contentClassName,
        )}
      >
        <DialogHeader>
          <DialogTitle className={destructive ? "text-destructive" : undefined}>
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {asForm ? (
          <form
            className="flex min-h-0 flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!disabled && !loading) onConfirm();
            }}
          >
            {fields}
            {footer}
          </form>
        ) : (
          <>
            {fields}
            {footer}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
