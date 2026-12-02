export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function extractApiError(error, fallback = "Something went wrong. Please try again.") {
  const data = error?.response?.data;
  if (!data) return error?.message || fallback;
  if (typeof data === "string") return data;
  if (data.detail) return data.detail;
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length > 0) {
    return data.non_field_errors[0];
  }
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    if (Array.isArray(val) && val.length > 0) return `${firstKey}: ${val[0]}`;
    if (typeof val === "string") return `${firstKey}: ${val}`;
  }
  return fallback;
}

export const EXPENSE_CATEGORIES = [
  { value: "seeds", label: "Seeds" },
  { value: "fertilizers", label: "Fertilizers" },
  { value: "pesticides", label: "Pesticides" },
  { value: "labour", label: "Labour" },
  { value: "irrigation", label: "Irrigation" },
  { value: "equipment", label: "Equipment" },
  { value: "transportation", label: "Transportation" },
  { value: "other", label: "Other" },
];

export const INCOME_CATEGORIES = [
  { value: "crop_sales", label: "Crop sales" },
  { value: "government_benefits", label: "Government benefits" },
  { value: "other_farm_income", label: "Other farm income" },
];

export const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

export const SOIL_TYPES = [
  { value: "alluvial", label: "Alluvial" },
  { value: "black", label: "Black (Regur)" },
  { value: "red", label: "Red" },
  { value: "laterite", label: "Laterite" },
  { value: "loamy", label: "Loamy" },
  { value: "sandy", label: "Sandy" },
  { value: "clay", label: "Clay" },
  { value: "other", label: "Other" },
];

export const FARMER_CATEGORIES = [
  { value: "marginal", label: "Marginal (< 2.5 acres)" },
  { value: "small", label: "Small (2.5 - 5 acres)" },
  { value: "semi_medium", label: "Semi-Medium (5 - 10 acres)" },
  { value: "medium", label: "Medium (10 - 25 acres)" },
  { value: "large", label: "Large (> 25 acres)" },
];
