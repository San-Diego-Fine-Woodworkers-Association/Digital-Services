import type { Meta, StoryObj } from "@storybook/react-vite";
import { BookMarked, CalendarPlus, LogOut, ShieldCheck, User } from "lucide-react";
import { TooltipTrigger, Tooltip } from "../Atoms/Tooltip.js";
import { AccountMenu } from "../Molecules/AccountMenu.js";
import { MenuItem } from "../Molecules/Menu.js";
import type { ReactNode } from "react";
import mark from "@sdwa/tokens/logos/wcosd-mark-on-light.svg";
import { NavLink } from "../Atoms/NavLink.js";
import { Button } from "../Atoms/Button.js";
import { AppShell, BottomNav, BottomNavLink } from "./AppShell.js";

const meta: Meta<typeof AppShell> = {
  component: AppShell,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof AppShell>;

const logo = <img src={mark} alt="" className="h-9 w-auto" />;

/** diw's frame: mark and name at the left, header nav on desktop, a tab bar on phones and tablets. */
function Frame({ actions }: { actions: ReactNode }) {
  return (
    <AppShell
      logo={logo}
      title="Design in Wood"
      navigation={
        <>
          <NavLink href="#slots">Volunteer slots</NavLink>
          <NavLink href="#mine" isActive>My registrations</NavLink>
          <NavLink href="#profile">Profile</NavLink>
          <NavLink href="#admin">Admin</NavLink>
        </>
      }
      actions={actions}
      bottomNav={
        <BottomNav>
          <BottomNavLink href="#slots" icon={CalendarPlus}>Sign up</BottomNavLink>
          <BottomNavLink href="#mine" icon={BookMarked} isActive>My slots</BottomNavLink>
          <BottomNavLink href="#profile" icon={User}>Profile</BottomNavLink>
          <BottomNavLink href="#admin" icon={ShieldCheck}>Admin</BottomNavLink>
        </BottomNav>
      }
    >
      <div className="mx-auto w-full max-w-3xl p-6">
        <h1 className="mb-4 text-3xl">My registrations</h1>
        {Array.from({ length: 12 }, (_, i) => (
          <p key={`p${i}`} className="mb-3 text-muted-foreground">
            Page content scrolls under the sticky header. On phones the tab bar
            stays at the bottom and the content leaves room for it.
          </p>
        ))}
      </div>
    </AppShell>
  );
}

/**
 * Account menu: the person button opens who's signed in, quick links and
 * Sign out.
 */
export const DesignInWood: Story = {
  render: () => (
    <Frame
      actions={
        <AccountMenu name="Jane Doe" detail="Member 10421" onSignOut={() => {}}>
          <MenuItem href="#profile" icon={<User aria-hidden="true" />}>Profile</MenuItem>
          <MenuItem href="#mine" icon={<BookMarked aria-hidden="true" />}>My registrations</MenuItem>
        </AccountMenu>
      }
    />
  ),
};

/** The alternative: a single sign-out icon button, labelled by a tooltip. */
export const SignOutIcon: Story = {
  render: () => (
    <Frame
      actions={
        <TooltipTrigger>
          <Button variant="quiet" aria-label="Sign out" className="size-11 p-0">
            <LogOut aria-hidden="true" className="size-5" />
          </Button>
          <Tooltip>Sign out</Tooltip>
        </TooltipTrigger>
      }
    />
  ),
};
