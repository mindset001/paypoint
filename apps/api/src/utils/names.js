const letters = (text) => String(text || '').toLowerCase().replace(/[^a-z]/g, '');

// Strips everything but letters before comparing — Nigerian name records
// often differ in spacing, hyphenation or case, not in substance.
const namesRoughlyMatch = (a, b) => letters(a) === letters(b);

// Does a bank account name belong to this person? Bank names add middle names
// and put surnames first ("SHITTU MOSHOOD ADEMOLA"), so check that both the
// first and last name appear, in any order. Either the name on their Paycen
// account or the name on their verified ID will do.
const accountNameMatches = (accountName, user) => {
  const haystack = letters(accountName);
  const mentions = (first, last) => letters(first).length >= 2 && letters(last).length >= 2
    && haystack.includes(letters(first)) && haystack.includes(letters(last));
  if (mentions(user?.firstName, user?.lastName)) return true;
  const [first, ...rest] = String(user?.kyc?.verifiedName || '').trim().split(/\s+/);
  return rest.length > 0 && mentions(first, rest[rest.length - 1]);
};

module.exports = { namesRoughlyMatch, accountNameMatches };
