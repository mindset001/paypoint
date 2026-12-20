// Makes typed text safe to put inside a RegExp: "(" or "+" typed into a search
// box must match those characters, not break or slow down the query.
module.exports = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
