import type { Meta, StoryObj } from "@storybook/react-vite";
import { Card, CardContent } from "../Molecules/Card.js";
import { Skeleton } from "./Skeleton.js";

const meta: Meta<typeof Skeleton> = {
  component: Skeleton,
};

export default meta;
type Story = StoryObj<typeof Skeleton>;

/** diw's loading state: three stat cards while the admin dashboard loads. */
export const DashboardLoading: Story = {
  render: () => (
    <div aria-busy="true" aria-label="Loading dashboard" className="grid gap-4 sm:grid-cols-3">
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
  ),
};

/** Text lines inside a card. */
export const CardLoading: Story = {
  render: () => (
    <Card className="max-w-sm">
      <CardContent className="flex flex-col gap-3">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="mt-2 h-9 w-28" />
      </CardContent>
    </Card>
  ),
};
