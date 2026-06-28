const calculatePricing = (items) => {
  if (!items || items.length === 0) {
    return {
      subtotal: 0,
      subtotalDiscountPercentage: 0,
      subtotalDiscountAmount: 0,
      diversityDiscountAmount: 0,
      totalDiscountAmount: 0,
      finalTotal: 0,
      appliedPromotions: []
    };
  }

  let subtotal = 0;
  const uniqueItemsCount = items.length;

  items.forEach(item => {
    subtotal += (item.product.price * item.quantity);
  });

  subtotal = Math.round(subtotal * 100) / 100;

  let subtotalDiscountPercentage = 0;
  if (subtotal >= 500) {
    subtotalDiscountPercentage = 20;
  } else if (subtotal >= 200) {
    subtotalDiscountPercentage = 15;
  } else if (subtotal >= 100) {
    subtotalDiscountPercentage = 10;
  }

  const subtotalDiscountAmount = Math.round((subtotal * (subtotalDiscountPercentage / 100)) * 100) / 100;

  let diversityDiscountAmount = 0;
  if (uniqueItemsCount >= 3) {
    diversityDiscountAmount = 10;
  }

  let totalDiscountAmount = subtotalDiscountAmount + diversityDiscountAmount;
  let finalTotal = subtotal - totalDiscountAmount;

  if (finalTotal < 0) {
    finalTotal = 0;
    totalDiscountAmount = subtotal;
  } else {
    finalTotal = Math.round(finalTotal * 100) / 100;
  }

  const appliedPromotions = [];
  if (subtotalDiscountPercentage > 0) {
    appliedPromotions.push({
      name: `${subtotalDiscountPercentage}% Subtotal Discount`,
      type: 'SUBTOTAL_TIER',
      amount: subtotalDiscountAmount
    });
  }
  if (diversityDiscountAmount > 0) {
    appliedPromotions.push({
      name: `Flat Rs 10 Diversity Reward`,
      type: 'DIVERSITY_TIER',
      amount: diversityDiscountAmount
    });
  }

  return {
    subtotal,
    subtotalDiscountPercentage,
    subtotalDiscountAmount,
    diversityDiscountAmount,
    totalDiscountAmount,
    finalTotal,
    appliedPromotions
  };
};

module.exports = {
  calculatePricing
};
