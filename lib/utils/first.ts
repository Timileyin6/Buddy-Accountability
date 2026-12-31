/** One value from the address (`?next=a&next=b` gives a list: the first counts). */
export const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);
