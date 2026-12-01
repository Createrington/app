import * as React from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { Toaster } from "sonner";

const TOAST_ICONS = {
  success: <CircleCheck />,
  error: <CircleAlert />,
  warning: <TriangleAlert />,
  info: <Info />,
  close: <X className="close-turn group-hover:[--close-turn:90deg]" />,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        theme="dark"
        position="bottom-right"
        closeButton
        gap={18}
        icons={TOAST_ICONS}
        toastOptions={{
          duration: 3000,
          classNames: {
            toast: "mc-toast",
            closeButton: "group",
            actionButton: "mc-btn mc-btn--block",
          },
        }}
      />
    </>
  );
}
