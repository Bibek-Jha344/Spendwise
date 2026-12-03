export type Category =
  | "Food & Drink"
  | "Shopping"
  | "Transport"
  | "Bills"
  | "Entertainment"
  | "Health"
  | "Other";

export type Transaction = {
  id: number;
  merchant: string;
  category: Category;
  date: string;
  amount: number;
  payment: string;
  initials: string;
  color: string;
};

export const categories: Category[] = [
  "Food & Drink",
  "Shopping",
  "Transport",
  "Bills",
  "Entertainment",
  "Health",
  "Other",
];
