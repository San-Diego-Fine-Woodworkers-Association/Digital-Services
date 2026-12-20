import type { Meta, StoryObj } from "@storybook/react-vite";
import { BookMarked, CalendarPlus, ShieldCheck, User } from "lucide-react";
import horizontalLogo from "@sdwa/tokens/logos/wcosd-horizontal-on-light.svg";
import shortLogo from "@sdwa/tokens/logos/wcosd-short-on-light.png";
import { Link } from "react-aria-components";
import { NavLink } from "../Atoms/NavLink.js";
import { Button } from "../Atoms/Button.js";
import { AppShell, BottomNav, BottomNavLink } from "./AppShell.js";

const meta: Meta<typeof AppShell> = {
  component: AppShell,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof AppShell>;

const logo = (
  <Link href="#" aria-label="Design in Wood home" className="rounded-md outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring">
    {/* The full horizontal logo doesn't fit beside the actions on a phone. */}
    <img src={shortLogo} alt="" className="h-9 w-auto sm:hidden" />
    <img src={horizontalLogo} alt="" className="hidden h-9 w-auto sm:block" />
  </Link>
);

/**
 * diw's frame: header nav on desktop, a tab bar on phones and tablets.
 * Narrow the viewport to see the switch.
 */
export const DesignInWood: Story = {
  render: () => (
    <AppShell
      logo={logo}
      navigation={
        <>
          <NavLink href="#slots">Volunteer slots</NavLink>
          <NavLink href="#mine" isActive>My registrations</NavLink>
          <NavLink href="#profile">Profile</NavLink>
          <NavLink href="#admin">Admin</NavLink>
        </>
      }
      actions={<Button variant="secondary">Sign out</Button>}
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
  ),
};
