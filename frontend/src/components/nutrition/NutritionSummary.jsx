import React from 'react';

export default function NutritionSummary({ summary }) {
  if (!summary) return null;
  const { calories, protein, fiber, carbohydrates } = summary;
  return (
    <div className="nutrition-summary panel-stack">
      <h3>Daily Nutrition Summary</h3>
      <div className="summary-grid">
        <div><strong>Calories:</strong> {calories ?? '--'}</div>
        <div><strong>Protein:</strong> {protein ?? '--'}g</div>
        <div><strong>Fiber:</strong> {fiber ?? '--'}g</div>
        <div><strong>Carbs:</strong> {carbohydrates ?? '--'}g</div>
      </div>
    </div>
  );
}
