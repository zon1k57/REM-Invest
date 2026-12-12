export function createStatCard(label, value) {
  const card = document.createElement("article");
  card.className = "stat card";

  const labelElement = document.createElement("p");
  labelElement.className = "label";
  labelElement.textContent = label;

  const valueElement = document.createElement("p");
  valueElement.className = "stat-value";
  valueElement.textContent = String(value);

  card.append(labelElement, valueElement);
  return card;
}
