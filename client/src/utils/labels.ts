type Tx = (tr: string, en: string) => string;

export const statusLabel = (status: string, tx: Tx) =>
  ({
    Applied: tx('Başvuruldu', 'Applied'),
    Interview: tx('Mülakat', 'Interview'),
    Offer: tx('Teklif', 'Offer'),
    Rejected: tx('Reddedildi', 'Rejected'),
  })[status] ?? status;

// The note added by the Chrome extension is stored in English, so it is translated on display.
export const localizeNote = (note: string, tx: Tx) =>
  note.replace(
    /^(?:Added via Chrome Extension|Chrome eklentisiyle eklendi)(?: from (\S+)| \(([^)\n]+)\))?/,
    (_match, from?: string, inBrackets?: string) => {
      const source = from || inBrackets;
      return tx('Chrome eklentisiyle eklendi', 'Added via Chrome Extension') + (source ? ` (${source})` : '');
    }
  );
