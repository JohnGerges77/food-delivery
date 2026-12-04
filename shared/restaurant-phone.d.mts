export function restaurantPhoneText(value: unknown, allowWhatsAppLink?: boolean): string | null;

export function parseValidRestaurantPhone<Phone extends {
  number: string;
  isValid(): boolean;
  isNonGeographic(): boolean;
}>(value: unknown, parse: (text: string) => Phone | undefined, allowWhatsAppLink?: boolean): Phone | "" | null;
