import { CircleUser, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import {
  Header,
  Button as RACButton,
  MenuSection as RACMenuSection,
} from "react-aria-components";
import { Menu, MenuItem, MenuTrigger } from "./Menu.js";

export interface AccountMenuProps {
  /** The signed-in person's name, shown at the top of the menu. */
  name: string;
  /** Shown under the name, e.g. their email or member ID. */
  detail?: string;
  /** Runs when "Sign out" is chosen. */
  onSignOut: () => void;
  /** Extra MenuItems (Profile, My registrations…) above Sign out. */
  children?: ReactNode;
}

/**
 * The person button at the right of an app header. Opens a menu with who
 * is signed in, any extra items, and Sign out. For AppShell's `actions`.
 */
export function AccountMenu({ name, detail, onSignOut, children }: AccountMenuProps) {
  return (
    <MenuTrigger>
      <RACButton
        aria-label={`Account: ${name}`}
        className="flex size-11 items-center justify-center rounded-full text-foreground outline-none transition-colors data-[hovered]:bg-accent data-[pressed]:bg-accent data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring"
      >
        <CircleUser aria-hidden="true" className="size-7" strokeWidth={1.5} />
      </RACButton>
      <Menu placement="bottom end" aria-label="Account" className="min-w-56">
        <RACMenuSection aria-label={name}>
          <Header className="mb-1 border-border border-b px-3 pt-2 pb-2.5">
            <div className="font-medium text-foreground text-sm">{name}</div>
            {detail && <div className="text-muted-foreground text-xs">{detail}</div>}
          </Header>
          {children}
          <MenuItem id="sign-out" icon={<LogOut aria-hidden="true" />} onAction={onSignOut}>
            Sign out
          </MenuItem>
        </RACMenuSection>
      </Menu>
    </MenuTrigger>
  );
}
