/** ClockContext: an injectable time source so tests control the time of day. */

import { createContext, useContext } from "react";

export type Clock = () => Date;

export const ClockContext = createContext<Clock>(() => new Date());

export const useClock = (): Clock => useContext(ClockContext);
