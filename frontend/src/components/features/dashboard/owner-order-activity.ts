"use client";

import { createContext } from "react";
import type { OwnerOrder } from "@/services/owner-orders-service";

export const OwnerOrderActivity = createContext<(orders: OwnerOrder[]) => void>(() => {});
