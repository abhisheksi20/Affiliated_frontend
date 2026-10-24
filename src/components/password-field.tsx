"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CopyIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type PasswordFieldProps = Omit<React.ComponentProps<typeof Input>, "type"> & {
  copyValue?: string;
  allowCopy?: boolean;
};

export function PasswordField({
  className,
  copyValue = "",
  allowCopy = true,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={`${allowCopy ? "pr-16" : "pr-9"} ${className ?? ""}`}
      />
      <div className="absolute inset-y-0 right-1 flex items-center">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
        {allowCopy ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Copy password"
            onClick={() => {
              if (!copyValue) return;
              void navigator.clipboard.writeText(copyValue).then(() => {
                toast.success("Password copied");
              });
            }}
          >
            <CopyIcon />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
