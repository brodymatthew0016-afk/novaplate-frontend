import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';

export default function BuildYourOwnItem({ title, baseCalories, ingredients, onAdd, getDisplayPortion, includeTortilla, includeChips }) {
  const [selectedIngredients, setSelectedIngredients] = useState({});
  const [isExpanded, setIsExpanded] = useState(false);

  // Pre-select tortilla if this is a burrito (not bowl)
  // Pre-select tortilla or chips if specified
  useEffect(() => {
    if (includeTortilla) {
      const tortilla = ingredients.find(item => item.name.toLowerCase().includes('white tortilla'));
      if (tortilla) {
        setSelectedIngredients(prev => ({
          ...prev,
          [tortilla.id]: true
        }));
      }
    }
    if (includeChips) {
      const chips = ingredients.find(item => item.name.toLowerCase().includes('chips'));
      if (chips) {
        setSelectedIngredients(prev => ({
          ...prev,
          [chips.id]: true
        }));
      }
    }
  }, [includeTortilla, includeChips, ingredients]);

  // Group ingredients by type
  const groupedIngredients = ingredients.reduce((acc, ingredient) => {
    const name = ingredient.name.toLowerCase();
    
    // Categorize ingredients
    let category = 'Toppings';
    if (name.includes('tortilla')) category = 'Base';
    else if (name.includes('rice')) category = 'Rice';
    else if (name.includes('beans')) category = 'Beans';
    else if (name.includes('beef') || name.includes('chicken') || name.includes('vegetables') || name.includes('fajita')) category = 'Protein';
    
    if (!acc[category]) acc[category] = [];
    acc[category].push(ingredient);
    return acc;
  }, {});
  
  // Toggle ingredient selection
  const toggleIngredient = (ingredientId) => {
    setSelectedIngredients(prev => ({
      ...prev,
      [ingredientId]: !prev[ingredientId]
    }));
  };

  // Calculate totals
  const calculateTotals = () => {
    let totals = {
      calories: baseCalories || 0,
      protein: 0,
      carbs: 0,
      fat: 0
    };

    Object.entries(selectedIngredients).forEach(([id, isSelected]) => {
      if (isSelected) {
        const ingredient = ingredients.find(i => i.id === parseInt(id));
        if (ingredient) {
          totals.calories += ingredient.calories || 0;
          totals.protein += ingredient.protein || 0;
          totals.carbs += ingredient.carbs || 0;
          totals.fat += ingredient.fat || 0;
        }
      }
    });

    return totals;
  };

  const handleAdd = () => {
    const selectedItems = Object.entries(selectedIngredients)
      .filter(([_, isSelected]) => isSelected)
      .map(([id, _]) => ingredients.find(i => i.id === parseInt(id)))
      .filter(Boolean);

    if (selectedItems.length === 0) {
      Alert.alert('No Items Selected', 'Please select at least one ingredient');
      return;
    }

    const totals = calculateTotals();
    
    // Create a custom item with combined nutrition
    const customItem = {
      id: null, // Custom item, no menu_item_id
      name: title,
      calories: Math.round(totals.calories),
      protein: Math.round(totals.protein),
      carbs: Math.round(totals.carbs),
      fat: Math.round(totals.fat)
    };

    onAdd(customItem);
    
    // Reset selections
    setSelectedIngredients({});
    setIsExpanded(false);
  };

  const totals = calculateTotals();
  const hasSelections = Object.values(selectedIngredients).some(v => v);

  // Category order for display
  const categoryOrder = ['Base', 'Rice', 'Beans', 'Protein', 'Toppings'];
  const sortedCategories = categoryOrder.filter(cat => groupedIngredients[cat]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <TouchableOpacity 
        style={styles.header}
        onPress={() => setIsExpanded(!isExpanded)}
      >
        <View style={styles.headerLeft}>
          <Text style={styles.title}>{isExpanded ? '▼' : '▶'} {title}</Text>
        </View>
      </TouchableOpacity>

      {/* Expanded Content */}
      {isExpanded && (
        <View style={styles.content}>
          <ScrollView style={styles.ingredientsScroll} nestedScrollEnabled={true}>
            {sortedCategories.map(category => {
              const items = groupedIngredients[category];
              const isSingleChoice = ['Base', 'Rice', 'Beans', 'Protein'].includes(category);
              
              return (
                <View key={category} style={styles.categorySection}>
                  <Text style={styles.categoryTitle}>
                    {category} {isSingleChoice ? '(choose one)' : '(choose multiple)'}
                  </Text>
                  
                  {items.map(ingredient => {
                    const isSelected = selectedIngredients[ingredient.id];
                    
                    return (
                      <TouchableOpacity
                        key={ingredient.id}
                        style={[styles.ingredientItem, isSelected && styles.ingredientItemSelected]}
                        onPress={() => {
                          if (isSingleChoice) {
                            // Deselect others in same category
                            const newSelections = { ...selectedIngredients };
                            items.forEach(item => {
                              newSelections[item.id] = false;
                            });
                            newSelections[ingredient.id] = true;
                            setSelectedIngredients(newSelections);
                          } else {
                            toggleIngredient(ingredient.id);
                          }
                        }}
                      >
                        <View style={styles.ingredientInfo}>
                          <View style={styles.checkboxContainer}>
                            <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                              {isSelected && <Text style={styles.checkmark}>✓</Text>}
                            </View>
                            <View style={styles.ingredientTextContainer}>
                              <Text style={styles.ingredientName}>{ingredient.name}</Text>
                              <Text style={styles.ingredientPortion}>
                                {getDisplayPortion(ingredient.name, ingredient.portion, 'Cova')}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.ingredientMacros}>
                            {ingredient.calories} cal • {ingredient.protein}g P
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>

          {/* Totals and Add Button */}
          <View style={styles.footer}>
            <View style={styles.totalsContainer}>
              <Text style={styles.totalsLabel}>Total:</Text>
              <Text style={styles.totalsText}>
                {Math.round(totals.calories)} cal • {Math.round(totals.protein)}g P • {Math.round(totals.carbs)}g C • {Math.round(totals.fat)}g F
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.addButton, !hasSelections && styles.addButtonDisabled]}
              onPress={handleAdd}
              disabled={!hasSelections}
            >
              <Text style={styles.addButtonText}>Add to Log</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 12,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#fff',        // ← Change from '#E8F0F7' to white
    borderWidth: 1,                 // ← Add border
    borderColor: '#68A7D3',         // ← Blue border
    borderRadius: 8,                // ← Rounded corners
    marginBottom: 8,                // ← Add spacing
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#003D7A',
  },
  selectionCount: {
    marginLeft: 8,
    fontSize: 14,
    color: '#68A7D3',
  },
  headerTotals: {
    fontSize: 14,
    fontWeight: '600',
    color: '#003D7A',
  },
  content: {
    padding: 15,
    maxHeight: 500,
  },
  ingredientsScroll: {
    maxHeight: 350,
  },
  categorySection: {
    marginBottom: 20,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
  },
  ingredientItem: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: 8,
    backgroundColor: '#FAFAFA',
  },
  ingredientItemSelected: {
    borderColor: '#68A7D3',
    backgroundColor: '#F0F8FF',
  },
  ingredientInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#ccc',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#68A7D3',
    borderColor: '#68A7D3',
  },
  checkmark: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  ingredientTextContainer: {
    flex: 1,
  },
  ingredientName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  ingredientPortion: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  ingredientMacros: {
    fontSize: 13,
    color: '#999',
    marginLeft: 10,
  },
  footer: {
    marginTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    paddingTop: 15,
  },
  totalsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  totalsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginRight: 8,
  },
  totalsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#003D7A',
  },
  addButton: {
    backgroundColor: '#68A7D3',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  addButtonDisabled: {
    backgroundColor: '#ccc',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});