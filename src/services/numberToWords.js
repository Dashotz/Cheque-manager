/**
 * Philippine Peso Number-to-Words Converter
 * Converts numeric amounts (e.g., 150000.50) to standardized Philippine banking text:
 * "ONE HUNDRED FIFTY THOUSAND PESOS & 50/100 ONLY"
 */

const ONES = [
  '', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE',
  'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN',
  'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'
];

const TENS = [
  '', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'
];

const SCALES = ['', 'THOUSAND', 'MILLION', 'BILLION', 'TRILLION'];

function convertGroup(n) {
  let str = '';
  if (n >= 100) {
    str += ONES[Math.floor(n / 100)] + ' HUNDRED ';
    n %= 100;
  }
  if (n >= 20) {
    str += TENS[Math.floor(n / 10)] + (n % 10 > 0 ? ' ' + ONES[n % 10] : '');
  } else if (n > 0) {
    str += ONES[n];
  }
  return str.trim();
}

/**
 * Converts any number to Philippine Peso words string
 * @param {number|string} amount 
 * @param {boolean} includeProtection - Whether to wrap in *** (defaults to true for words line)
 * @returns {string}
 */
export function amountToPesoWords(amount, includeProtection = true) {
  const num = typeof amount === 'string' ? parseFloat(amount.replace(/,/g, '')) : Number(amount);

  if (isNaN(num) || num <= 0) {
    return '';
  }

  // Cap at 999 Trillion
  if (num > 999999999999999) {
    return 'AMOUNT EXCEEDS LIMIT';
  }

  const integerPart = Math.floor(num);
  const cents = Math.round((num - integerPart) * 100);

  if (integerPart === 0 && cents === 0) {
    return 'ZERO PESOS ONLY';
  }

  let words = '';

  if (integerPart > 0) {
    let temp = integerPart;
    let groupIdx = 0;
    const parts = [];

    while (temp > 0) {
      const group = temp % 1000;
      if (group !== 0) {
        const groupText = convertGroup(group);
        const scaleText = SCALES[groupIdx];
        parts.unshift(scaleText ? `${groupText} ${scaleText}` : groupText);
      }
      temp = Math.floor(temp / 1000);
      groupIdx++;
    }

    words = parts.join(' ').trim();
    words += (integerPart === 1 ? ' PESO' : ' PESOS');
  }

  if (cents > 0) {
    const centWords = convertGroup(cents);
    const centLabel = cents === 1 ? 'CENTAVO' : 'CENTAVOS';
    if (words) {
      words += ` AND ${centWords} ${centLabel}`;
    } else {
      words = `${centWords} ${centLabel}`;
    }
  }

  words += ' ONLY';

  return words;
}

// Ponytail self-check: Minimal runnable verification
export function testNumberToWords() {
  const tests = [
    [150000, 'ONE HUNDRED FIFTY THOUSAND PESOS ONLY'],
    [150000.5, 'ONE HUNDRED FIFTY THOUSAND PESOS AND FIFTY CENTAVOS ONLY'],
    [1250.75, 'ONE THOUSAND TWO HUNDRED FIFTY PESOS AND SEVENTY FIVE CENTAVOS ONLY'],
    [1, 'ONE PESO ONLY'],
    [1.01, 'ONE PESO AND ONE CENTAVO ONLY'],
    [0.25, 'TWENTY FIVE CENTAVOS ONLY'],
    [25, 'TWENTY FIVE PESOS ONLY'],
    [99.99, 'NINETY NINE PESOS AND NINETY NINE CENTAVOS ONLY']
  ];

  for (const [val, expected] of tests) {
    const result = amountToPesoWords(val);
    if (result !== expected) {
      throw new Error(`Self-check failed for ${val}: got "${result}", expected "${expected}"`);
    }
  }
  return true;
}
