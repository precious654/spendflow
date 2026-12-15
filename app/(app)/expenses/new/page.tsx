import type { Metadata } from "next";
import { NewExpenseView } from "@/components/views/new-expense";

export const metadata: Metadata = { title: "New expense" };

export default function NewExpensePage() {
  return <NewExpenseView />;
}
