const randomInt = (min, max) => {
  if (typeof min !== "number" || min <= 0 || /[^0-9]/.test(min + "")) {
    return 0;
  }

  if (typeof max !== "number" || max <= 0 || /[^0-9]/.test(max + "")) {
    return 0;
  }

  if (max < min) {
    return min;
  }

  if (max === min) {
    return min;
  }
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

const randomCode = (min = 10, max = 15, hasSymbol = false) => {
  const SYMBOL = 3;
  const LETTER = 1;
  const LOWERCASE = 5;

  let realMin = min,
    realMax = max;
  if (typeof min !== "number" || min <= 0 || /[^0-9]/.test(min + "")) {
    realMin = 10;
  }

  if (typeof max !== "number" || max <= 0 || /[^0-9]/.test(max + "")) {
    realMax = 15;
  }

  if (max < min || max === min) {
    realMin = 10;
    realMax = 15;
  }

  const length = randomInt(realMin, realMax);
  const letters = [
    "a",
    "b",
    "c",
    "d",
    "e",
    "f",
    "g",
    "h",
    "i",
    "j",
    "k",
    "l",
    "m",
    "n",
    "o",
    "p",
    "q",
    "r",
    "s",
    "t",
    "u",
    "v",
    "w",
    "x",
    "y",
    "z",
  ];
  const symbols = ["_", "!", "@"];
  let finalCode = "";
  let currentCharType = -1;

  for (let i = 1; i <= length; i++) {
    if (hasSymbol) {
      currentCharType = randomInt(1, 3);
    } else {
      currentCharType = randomInt(1, 2);
    }

    if (currentCharType === SYMBOL) {
      let randKey = randomInt(1, 3) - 1;
      finalCode += symbols[randKey];
    } else if (currentCharType === LETTER) {
      let randKey = randomInt(1, 26) - 1;
      let letterCase = randomInt(4, 5);
      if (letterCase === LOWERCASE) {
        finalCode += letters[randKey];
      } else {
        finalCode += letters[randKey].toUpperCase();
      }
    } else {
      finalCode += randomInt(1, 10) - 1;
    }
  }

  return finalCode;
};

const checkUserBalance = (user, amount) => {
  if (user.isOverdraft) {
    if (Number(user.credit) + Number(user.overdraft) >= amount) {
      return true;
    } else {
      return false;
    }
  } else {
    if (Number(user.credit) >= amount) {
      return true;
    } else {
      return false;
    }
  }
};

module.exports = {
  randomCode,
  checkUserBalance
};
