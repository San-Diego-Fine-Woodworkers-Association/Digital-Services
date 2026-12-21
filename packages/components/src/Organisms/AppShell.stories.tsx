import type { Meta, StoryObj } from "@storybook/react-vite";
import { BookMarked, CalendarPlus, ShieldCheck, User } from "lucide-react";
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

/**
 * diw's frame. Phones: mark, "DiW" centered, Sign out. Tablets: the full
 * name beside the mark. Desktop: header nav; below that, a tab bar.
 */
export const DesignInWood: Story = {
  render: () => (
    <AppShell
      logo={logo}
      title="Design in Wood"
      shortTitle="DiW"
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
