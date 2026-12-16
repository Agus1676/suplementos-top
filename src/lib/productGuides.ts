import { NutritionalRow, Product } from '../types';

export interface UsageStep {
  title: string;
  description: string;
}

export interface ProductGuide {
  showNutritionTable: boolean;
  nutritionSubtitle?: string;
  nutritionalRows: NutritionalRow[];
  usageSectionTitle: string;
  usageHeaderTitle: string;
  usageSteps: UsageStep[];
}

export function parseCustomUsageSteps(howToUse?: string): UsageStep[] | null {
  if (!howToUse || !howToUse.trim()) return null;
  const trimmed = howToUse.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const valid = parsed
          .filter((s) => s && (String(s.title || '').trim() || String(s.description || '').trim()))
          .map((s) => ({
            title: String(s.title || 'Recomendación').trim(),
            description: String(s.description || '').trim(),
          }));
        if (valid.length > 0) return valid;
      }
    } catch {
      // fall through
    }
  }
  return [{ title: 'Modo de Uso', description: trimmed }];
}

export function getProductGuide(product: Product): ProductGuide {
  const base = buildBaseProductGuide(product);
  const customUsage = parseCustomUsageSteps(product.howToUse);
  if (customUsage && customUsage.length > 0) {
    return { ...base, usageSteps: customUsage };
  }
  return base;
}

function buildBaseProductGuide(product: Product): ProductGuide {
  const id = product.id.toLowerCase();
  const slug = product.slug.toLowerCase();
  const name = product.name.toLowerCase();
  const key = `${id} ${slug} ${name}`;

  const customTable =
    Array.isArray(product.nutritionalTable) && product.nutritionalTable.length > 0
      ? product.nutritionalTable
      : null;

  // 1. ACCESORIOS (No nutritional table)
  if (product.categoryId === 'cat-accesorios') {
    let usageSteps: UsageStep[] = [
      {
        title: 'Uso Diario',
        description: 'Accesorio deportivo diseñado para acompañarte en cada entrenamiento con máxima resistencia y practicidad.',
      },
      {
        title: 'Limpieza y Cuidado',
        description: 'Lavar con agua fría o tibia y detergente suave después de cada uso. Secar bien antes de guardar.',
      },
      {
        title: 'Conservación',
        description: 'Guardar en un lugar seco y ventilado para prolongar la vida útil de los materiales.',
      },
    ];

    if (key.includes('guantes')) {
      usageSteps = [
        {
          title: 'Colocación y Ajuste',
          description: 'Elegí tu talle (M, L o XL) y ajustá las muñequeras sin cortar la circulación para lograr agarre firme en barras, mancuernas y poleas.',
        },
        {
          title: 'Agarre Antideslizante',
          description: 'La palma de silicona mejora la tracción y protege tus manos contra callos y ampollas en series pesadas.',
        },
        {
          title: 'Lavado Recomendado',
          description: 'Lavar a mano con agua fría y jabón neutro. Dejar secar a la sombra; no usar lavarropas ni secadora.',
        },
      ];
    } else if (key.includes('scoop')) {
      usageSteps = [
        {
          title: 'Dosificación Exacta (5 g)',
          description: 'Cargá el scoop al ras para obtener una medida precisa de 5 gramos de creatina monohidrato, glutamina o pre-entreno.',
        },
        {
          title: 'Higiene',
          description: 'Mantené la cuchara seca dentro del pote o envase para evitar que el polvo absorba humedad.',
        },
        {
          title: 'Material Apto Alimentos',
          description: 'Plástico resistente reutilizable, fácil de lavar con agua y detergente suave.',
        },
      ];
    } else if (key.includes('llavero')) {
      usageSteps = [
        {
          title: 'Carga de Suplemento (30 g)',
          description: 'Desenroscá la base ancha para cargar hasta 30 g de proteína, creatina o pre-entreno sin derrames.',
        },
        {
          title: 'Pico Embudo Práctico',
          description: 'Retirá la tapa superior angosta para verter el polvo directamente en cualquier botella o shaker.',
        },
        {
          title: 'Transporte Seguro',
          description: 'Enganchalo con el mosquetón a tu mochila, bolso o llaves del gimnasio.',
        },
      ];
    } else if (key.includes('shaker')) {
      usageSteps = [
        {
          title: 'Preparación Sin Grumos',
          description: 'Colocá primero 250–350 ml de agua o leche, agregá el suplemento, cerrá la tapa a rosca y agitá 15 segundos.',
        },
        {
          title: 'Cierre Hermético BPA Free',
          description: 'Fabricado en plástico libre de BPA con rejilla anti-grumos y tapa antiderrame apta para mochila.',
        },
        {
          title: 'Limpieza Post-Uso',
          description: 'Enjuagá apenas termines tu batido para evitar olores. Apto para rejilla superior del lavavajillas.',
        },
      ];
    }

    return {
      showNutritionTable: false,
      nutritionalRows: [],
      usageSectionTitle: 'USO Y CUIDADOS DEL PRODUCTO',
      usageHeaderTitle: 'RECOMENDACIONES DE USO Y CUIDADO',
      usageSteps,
    };
  }

  // 2. VITAMINA C 1000MG
  if (key.includes('vitamina-c') || key.includes('vitamina c')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (1 cápsula). Libre de gluten (Sin TACC).',
      nutritionalRows: customTable || [
        { nutrient: 'Vitamina C (Ácido Ascórbico)', perServing: '1000 mg', dailyValue: '2222%' },
        { nutrient: 'Valor Energético', perServing: '0 kcal', dailyValue: '0%' },
        { nutrient: 'Carbohidratos Totales', perServing: '0 g', dailyValue: '0%' },
        { nutrient: 'Proteínas', perServing: '0 g', dailyValue: '0%' },
        { nutrient: 'Grasas Totales', perServing: '0 g', dailyValue: '0%' },
        { nutrient: 'Sodio', perServing: '0 mg', dailyValue: '0%' },
      ],
      usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
      usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
      usageSteps: [
        {
          title: 'Dosis Diaria',
          description: 'Ingerir 1 cápsula por día junto con un vaso de agua (200 ml). No requiere preparación ni batido.',
        },
        {
          title: 'Mejor Momento de Toma',
          description: 'Se recomienda tomarla junto con el desayuno o el almuerzo para optimizar su absorción y cuidar el estómago.',
        },
        {
          title: 'Combinación Ideal',
          description: 'Excelente sinergia tomada junto a Colágeno Hidrolizado o suplementos de Hierro para potenciar su aprovechamiento.',
        },
      ],
    };
  }

  // 3. MULTIVITAMÍNICO ALL IN ONE
  if (key.includes('multivit') || key.includes('all in one')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (1 cápsula). Complejo de 23 vitaminas y minerales.',
      nutritionalRows: customTable || [
        { nutrient: 'Vitamina A', perServing: '600 mcg', dailyValue: '100%' },
        { nutrient: 'Vitamina C', perServing: '45 mg', dailyValue: '100%' },
        { nutrient: 'Vitamina D3', perServing: '5 mcg', dailyValue: '100%' },
        { nutrient: 'Vitamina E', perServing: '10 mg', dailyValue: '100%' },
        { nutrient: 'Complejo B (B1, B2, B3, B6, B12)', perServing: '100% IDR', dailyValue: '100%' },
        { nutrient: 'Zinc / Hierro / Selenio', perServing: '7 mg / 14 mg / 34 mcg', dailyValue: '100%' },
      ],
      usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
      usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
      usageSteps: [
        {
          title: 'Dosis Diaria',
          description: 'Tomar 1 cápsula diaria con abundante agua.',
        },
        {
          title: 'Junto a Comidas',
          description: 'Consumir preferentemente con el desayuno o almuerzo para mejorar la absorción de vitaminas liposolubles (A, D, E).',
        },
        {
          title: 'Uso Continuo',
          description: 'Ideal para mantener niveles estables de micronutrientes durante todo el año en personas activas.',
        },
      ],
    };
  }

  // 4. OMEGA 3 FISH OIL
  if (key.includes('omega')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (1 cápsula blanda de 1000 mg).',
      nutritionalRows: customTable || [
        { nutrient: 'Valor Energético', perServing: '9 kcal', dailyValue: '0%' },
        { nutrient: 'Aceite de Pescado Concentrado', perServing: '1000 mg', dailyValue: '-' },
        { nutrient: 'EPA (Ácido Eicosapentaenoico)', perServing: '180 mg', dailyValue: '-' },
        { nutrient: 'DHA (Ácido Docosahexaenoico)', perServing: '120 mg', dailyValue: '-' },
        { nutrient: 'Grasas Totales', perServing: '1 g', dailyValue: '2%' },
      ],
      usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
      usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS BLANDAS)',
      usageSteps: [
        {
          title: 'Dosis Sugerida',
          description: 'Tomar 1 a 2 cápsulas blandas por día con un vaso de agua.',
        },
        {
          title: 'Con Comidas Principales',
          description: 'Ingerir junto al almuerzo o la cena para maximizar la absorción de ácidos grasos EPA y DHA.',
        },
        {
          title: 'Conservación',
          description: 'Mantener el frasco cerrado en lugar fresco y protegido de la luz solar directa.',
        },
      ],
    };
  }

  // 5. RESVERATROL 500
  if (key.includes('resveratrol')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (1 cápsula). Antioxidante concentrado.',
      nutritionalRows: customTable || [
        { nutrient: 'Trans-Resveratrol', perServing: '500 mg', dailyValue: '-' },
        { nutrient: 'Valor Energético', perServing: '0 kcal', dailyValue: '0%' },
        { nutrient: 'Carbohidratos / Grasas', perServing: '0 g', dailyValue: '0%' },
      ],
      usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
      usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
      usageSteps: [
        {
          title: 'Toma Diaria',
          description: 'Consumir 1 cápsula diaria con agua, preferentemente por la mañana.',
        },
        {
          title: 'Constancia',
          description: 'Su efecto antioxidante se potencia con el uso diario sostenido dentro de una alimentación equilibrada.',
        },
        {
          title: 'Sin TACC',
          description: 'Fórmula libre de gluten y sin azúcares añadidos.',
        },
      ],
    };
  }

  // 6. N.A.D GOLD NUTRITION
  if (key.includes('nad')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (1 cápsula). Precursor celular de NAD+.',
      nutritionalRows: customTable || [
        { nutrient: 'Vitamina B3 (Nicotinamida)', perServing: '85 mg', dailyValue: '531%' },
        { nutrient: 'D-Ribosa', perServing: '250 mg', dailyValue: '-' },
        { nutrient: 'Valor Energético', perServing: '0 kcal', dailyValue: '0%' },
      ],
      usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
      usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
      usageSteps: [
        {
          title: 'Dosis Diaria',
          description: 'Tomar 1 cápsula al día con un vaso de agua.',
        },
        {
          title: 'Horario Sugerido',
          description: 'Preferentemente por la mañana junto al desayuno para acompañar la energía celular durante el día.',
        },
        {
          title: 'Apto Vegano / Sin TACC',
          description: 'Cápsulas libres de gluten.',
        },
      ],
    };
  }

  // 7. CITRATO DE MAGNESIO (POLVO O CÁPSULAS)
  if (key.includes('magnesio')) {
    const isPolvo = key.includes('polvo') || key.includes('500g');
    return {
      showNutritionTable: true,
      nutritionSubtitle: isPolvo
        ? 'Valores por porción (3,5 g en polvo).'
        : 'Valores por porción (2 cápsulas).',
      nutritionalRows: customTable || [
        { nutrient: 'Citrato de Magnesio', perServing: isPolvo ? '3,5 g' : '1000 mg', dailyValue: '-' },
        { nutrient: 'Magnesio Elemental', perServing: isPolvo ? '400 mg' : '150 mg', dailyValue: isPolvo ? '154%' : '58%' },
        { nutrient: 'Valor Energético', perServing: '0 kcal', dailyValue: '0%' },
        { nutrient: 'Azúcares / Grasas', perServing: '0 g', dailyValue: '0%' },
      ],
      usageSectionTitle: 'MODO DE PREPARACIÓN & DOSIFICACIÓN',
      usageHeaderTitle: isPolvo ? 'MODO DE PREPARACIÓN EN POLVO' : 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
      usageSteps: isPolvo
        ? [
            {
              title: 'Preparación',
              description: 'Disolver 1 medida (3,5 g) en 200 ml de agua fría o jugo y revolver hasta su completa disolución.',
            },
            {
              title: 'Horario Ideal',
              description: 'Se recomienda tomarlo por la noche (30–60 min antes de dormir) para favorecer el descanso y la relajación muscular.',
            },
            {
              title: 'Uso Diario',
              description: 'Mantener el consumo diario ayuda a prevenir calambres y mejorar la recuperación.',
            },
          ]
        : [
            {
              title: 'Dosis Diaria',
              description: 'Ingerir 1 a 2 cápsulas diarias con abundante agua.',
            },
            {
              title: 'Horario Ideal',
              description: 'Preferentemente por la noche antes de acostarse o luego de entrenar.',
            },
            {
              title: 'Sin TACC',
              description: 'Fórmula de alta biodisponibilidad libre de gluten.',
            },
          ],
    };
  }

  // 8. COLÁGENO HIDROLIZADO (210G / PLUS / SPORT)
  if (key.includes('collagen') || key.includes('colageno')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (1 scoop). Colágeno hidrolizado de rápida absorción.',
      nutritionalRows: customTable || [
        { nutrient: 'Valor Energético', perServing: '40 kcal', dailyValue: '2%' },
        { nutrient: 'Proteínas (Péptidos de Colágeno)', perServing: '10 g', dailyValue: '13%' },
        { nutrient: 'Vitamina C', perServing: '45 mg', dailyValue: '100%' },
        { nutrient: 'Magnesio / Ác. Hialurónico', perServing: 'Según versión', dailyValue: '-' },
        { nutrient: 'Grasas y Azúcares', perServing: '0 g', dailyValue: '0%' },
      ],
      usageSectionTitle: 'MODO DE PREPARACIÓN & DOSIFICACIÓN',
      usageHeaderTitle: 'MODO DE PREPARACIÓN Y DOSIFICACIÓN',
      usageSteps: [
        {
          title: 'Preparación',
          description: 'Disolver 1 porción (1 scoop) en 200 a 250 ml de agua fría y agitar hasta disolver.',
        },
        {
          title: 'Momento del Día',
          description: 'Podés tomarlo en cualquier momento del día (en ayunas, post-entreno o antes de dormir).',
        },
        {
          title: 'Cuidado Articular y Piel',
          description: 'La constancia diaria durante 8 a 12 semanas optimiza el cuidado de tendones, articulaciones y elasticidad de la piel.',
        },
      ],
    };
  }

  // 9. PANCAKES PROTEICOS GRANGER FOODS
  if (key.includes('pancake') || key.includes('granger')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (50 g de premezcla). Rinde ~16 pancakes por pack.',
      nutritionalRows: customTable || [
        { nutrient: 'Valor Energético', perServing: '180 kcal', dailyValue: '9%' },
        { nutrient: 'Proteínas', perServing: '15 g', dailyValue: '20%' },
        { nutrient: 'Carbohidratos', perServing: '22 g', dailyValue: '7%' },
        { nutrient: 'Azúcares Agregados', perServing: '0 g', dailyValue: '0%' },
        { nutrient: 'Grasas Totales', perServing: '2,5 g', dailyValue: '4%' },
      ],
      usageSectionTitle: 'MODO DE PREPARACIÓN',
      usageHeaderTitle: 'CÓMO PREPARAR TUS PANCAKES EN 2 MINUTOS',
      usageSteps: [
        {
          title: '1. Mezclar',
          description: 'Colocar 50 g de premezcla (2 cucharadas colmadas) en un bowl y agregar 80–100 ml de agua. Batir con tenedor hasta lograr una masa sin grumos.',
        },
        {
          title: '2. Cocinar',
          description: 'Verter en sartén antiadherente precalentada a fuego medio-bajo. Cocinar 1 a 2 minutos por lado hasta dorar.',
        },
        {
          title: '3. Servir',
          description: 'Disfrutalos solos o con frutas, mantequilla de maní o miel en desayunos y meriendas fit.',
        },
      ],
    };
  }

  // 10. BARRITAS PROTEICAS CRUDDA
  if (key.includes('crudda') || key.includes('barrita')) {
    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por unidad (1 barrita de 40 g). Plant-Based y Sin TACC.',
      nutritionalRows: customTable || [
        { nutrient: 'Valor Energético', perServing: '165 kcal', dailyValue: '8%' },
        { nutrient: 'Proteína Vegetal', perServing: '9 g', dailyValue: '12%' },
        { nutrient: 'Fibra Alimentaria', perServing: '7 g', dailyValue: '28%' },
        { nutrient: 'Carbohidratos', perServing: '16 g', dailyValue: '5%' },
        { nutrient: 'Vitaminas A, E, D2 y B12', perServing: 'Fortificada', dailyValue: '-' },
      ],
      usageSectionTitle: 'MODO DE CONSUMO',
      usageHeaderTitle: 'CUÁNDO DISFRUTAR TUS BARRITAS CRUDDA',
      usageSteps: [
        {
          title: 'Listas para Comer',
          description: 'No requieren preparación. Llevá una en la mochila o cartera para resolver tu aporte proteico en cualquier lugar.',
        },
        {
          title: 'Pre o Post-Entreno',
          description: 'Ideales como colación energética antes de entrenar o recuperación rápida después de la actividad física.',
        },
        {
          title: 'Apta Celíacos y Veganos',
          description: '100% origen vegetal, sin gluten (Sin TACC) y sin conservantes artificiales.',
        },
      ],
    };
  }

  // 11. CREATINAS
  if (product.categoryId === 'cat-creatinas') {
    const isChew = key.includes('masticable') || key.includes('gentech');
    return {
      showNutritionTable: true,
      nutritionSubtitle: isChew
        ? 'Valores por porción (5 comprimidos masticables).'
        : 'Valores por porción (1 scoop = 5 g). 100% Creatina Monohidrato Pura.',
      nutritionalRows: customTable || [
        { nutrient: 'Creatina Monohidrato Pura', perServing: '5000 mg (5 g)', dailyValue: '-' },
        { nutrient: 'Valor Energético', perServing: isChew ? '12 kcal' : '0 kcal', dailyValue: '0%' },
        { nutrient: 'Proteínas', perServing: '0 g', dailyValue: '0%' },
        { nutrient: 'Grasas Totales', perServing: '0 g', dailyValue: '0%' },
        { nutrient: 'Sodio', perServing: '0 mg', dailyValue: '0%' },
      ],
      usageSectionTitle: 'MODO DE PREPARACIÓN & DOSIFICACIÓN',
      usageHeaderTitle: isChew ? 'DOSIFICACIÓN CREATINA MASTICABLE' : 'MODO DE PREPARACIÓN Y DOSIFICACIÓN',
      usageSteps: isChew
        ? [
            {
              title: 'Dosis Diaria',
              description: 'Masticar 5 comprimidos al día (equivalentes a una dosis efectiva completa de creatina). No requiere agua ni shaker.',
            },
            {
              title: 'Constancia Diaria',
              description: 'Consumir todos los días, incluyendo días de descanso, para mantener saturados los depósitos musculares.',
            },
            {
              title: 'Hidratación',
              description: 'Acompañar con buena ingesta de agua a lo largo del día.',
            },
          ]
        : [
            {
              title: 'Dosis Diaria (5 g)',
              description: 'Disolver 1 scoop (5 g) en 200 a 250 ml de agua, jugo o junto a tu batido de proteínas.',
            },
            {
              title: 'Todos los Días',
              description: 'La creatina funciona por acumulación: tomala todos los días, incluso los días que no entrenás.',
            },
            {
              title: 'Hidratación',
              description: 'Mantené una buena hidratación diaria (2 a 3 litros de agua) para potenciar el rendimiento y volumen celular.',
            },
          ],
    };
  }

  // 12. PRE-ENTRENOS, CAFEÍNA, THERMO FUEL, TESTO GOLD
  if (product.categoryId === 'cat-pre-entrenos') {
    if (key.includes('cafeina') || key.includes('caffeine')) {
      return {
        showNutritionTable: true,
        nutritionSubtitle: 'Valores por porción (1 cápsula).',
        nutritionalRows: customTable || [
          { nutrient: 'Cafeína Anhidra Pura', perServing: '200 mg', dailyValue: '-' },
          { nutrient: 'Valor Energético', perServing: '0 kcal', dailyValue: '0%' },
        ],
        usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
        usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
        usageSteps: [
          {
            title: 'Pre-Entreno',
            description: 'Tomar 1 cápsula con agua 20 a 30 minutos antes de entrenar para máximo foco y energía.',
          },
          {
            title: 'No Exceder la Dosis',
            description: 'No superar 1 a 2 cápsulas diarias. Evitar tomar dentro de las 6 horas previas a dormir.',
          },
          {
            title: 'Sin Calorías',
            description: 'Apta para etapas de definición y ayuno intermitente.',
          },
        ],
      };
    }

    if (key.includes('thermo')) {
      return {
        showNutritionTable: true,
        nutritionSubtitle: 'Valores por porción (2 cápsulas). Fórmula termogénica.',
        nutritionalRows: customTable || [
          { nutrient: 'Extracto de Té Verde + Guaraná + L-Carnitina', perServing: 'Complejo Activo', dailyValue: '-' },
          { nutrient: 'Cafeína', perServing: '150 mg', dailyValue: '-' },
          { nutrient: 'Valor Energético', perServing: '0 kcal', dailyValue: '0%' },
        ],
        usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
        usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
        usageSteps: [
          {
            title: 'Inicio Gradual',
            description: 'Comenzar con 1–2 cápsulas al día con agua para evaluar tolerancia.',
          },
          {
            title: 'Antes de Entrenar',
            description: 'Tomar 30 minutos antes de la actividad física o por la mañana. Evitar por la noche.',
          },
          {
            title: 'Acompañar con Agua',
            description: 'Mantener buena hidratación durante el entrenamiento.',
          },
        ],
      };
    }

    if (key.includes('testo')) {
      return {
        showNutritionTable: true,
        nutritionSubtitle: 'Valores por porción (4 cápsulas). Booster natural.',
        nutritionalRows: customTable || [
          { nutrient: 'Ácido D-Aspártico', perServing: '1500 mg', dailyValue: '-' },
          { nutrient: 'L-Arginina', perServing: '750 mg', dailyValue: '-' },
          { nutrient: 'Extractos Botánicos (Fenogreco / Ortiga / Brócoli)', perServing: '600 mg', dailyValue: '-' },
          { nutrient: 'Zinc / Boro / Vitamina B6', perServing: '15 mg / 6 mg / 10 mg', dailyValue: '100%+' },
        ],
        usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
        usageHeaderTitle: 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)',
        usageSteps: [
          {
            title: 'Dosis Diaria',
            description: 'Tomar 4 cápsulas diarias con un vaso de agua.',
          },
          {
            title: 'Horario Sugerido',
            description: 'Preferentemente antes de acostarse (o divididas en 2 tomas diarias junto a comidas).',
          },
          {
            title: 'Público Recomendado',
            description: 'Formulado para hombres adultos (+21 años) que buscan optimizar fuerza y vitalidad naturalmente.',
          },
        ],
      };
    }

    return {
      showNutritionTable: true,
      nutritionSubtitle: 'Valores por porción (1 scoop). Pre-entreno en polvo.',
      nutritionalRows: customTable || [
        { nutrient: 'Beta-Alanina', perServing: '2000 mg', dailyValue: '-' },
        { nutrient: 'L-Citrulina / L-Arginina', perServing: '2500 mg', dailyValue: '-' },
        { nutrient: 'Cafeína Anhidra', perServing: '180 mg', dailyValue: '-' },
        { nutrient: 'Valor Energético', perServing: '10 kcal', dailyValue: '0%' },
      ],
      usageSectionTitle: 'MODO DE PREPARACIÓN & DOSIFICACIÓN',
      usageHeaderTitle: 'MODO DE PREPARACIÓN PRE-ENTRENO',
      usageSteps: [
        {
          title: 'Preparación',
          description: 'Mezclar 1 scoop al ras en 250–300 ml de agua fría y agitar durante 15 segundos.',
        },
        {
          title: '20–30 Minutos Antes',
          description: 'Consumir 20 a 30 minutos antes de iniciar tu entrenamiento de fuerza o alta intensidad.',
        },
        {
          title: 'Evaluar Tolerancia',
          description: 'Si es tu primera vez, comenzá con medio scoop y evitá consumirlo cerca de la hora de dormir.',
        },
      ],
    };
  }

  // 13. AMINOÁCIDOS (GLUTAMINA / HMB)
  if (product.categoryId === 'cat-aminoacidos') {
    const isHmb = key.includes('hmb');
    return {
      showNutritionTable: true,
      nutritionSubtitle: isHmb
        ? 'Valores por porción (3 cápsulas).'
        : 'Valores por porción (1 scoop = 5 g). 100% L-Glutamina Pura.',
      nutritionalRows: customTable || (isHmb
        ? [
            { nutrient: 'HMB (Beta-Hidroxi Beta-Metilbutirato)', perServing: '3000 mg', dailyValue: '-' },
            { nutrient: 'Valor Energético', perServing: '0 kcal', dailyValue: '0%' },
          ]
        : [
            { nutrient: 'L-Glutamina Micronizada', perServing: '5000 mg (5 g)', dailyValue: '-' },
            { nutrient: 'Valor Energético', perServing: '20 kcal', dailyValue: '1%' },
            { nutrient: 'Grasas / Carbohidratos', perServing: '0 g', dailyValue: '0%' },
          ]),
      usageSectionTitle: 'MODO DE USO & DOSIFICACIÓN',
      usageHeaderTitle: isHmb ? 'DOSIFICACIÓN RECOMENDADA (CÁPSULAS)' : 'MODO DE PREPARACIÓN Y DOSIFICACIÓN',
      usageSteps: isHmb
        ? [
            {
              title: 'Dosis Diaria',
              description: 'Ingerir 3 cápsulas diarias repartidas con las comidas o antes/después de entrenar.',
            },
            {
              title: 'Preservación Muscular',
              description: 'Ideal en etapas de definición o entrenamientos de alto volumen para reducir el catabolismo.',
            },
          ]
        : [
            {
              title: 'Preparación',
              description: 'Disolver 1 scoop (5 g) en 200 ml de agua o junto a tu batido post-entreno.',
            },
            {
              title: 'Recuperación Nocturna',
              description: 'También podés tomar una porción antes de dormir para acompañar la recuperación muscular e inmune.',
            },
          ],
    };
  }

  // 14. PROTEÍNAS & GANADORES (DEFAULT)
  const isMass = key.includes('mutant') || key.includes('mass');
  return {
    showNutritionTable: true,
    nutritionSubtitle: isMass
      ? 'Valores por porción (ganador de peso). Porcentajes de valores diarios (%VD) basados en 2.000 kcal.'
      : 'Valores calculados por porción de referencia. Los porcentajes de valores diarios (%VD) están basados en una dieta de 2.000 kcal.',
    nutritionalRows: customTable || (isMass
      ? [
          { nutrient: 'Valor Energético', perServing: '330 kcal', dailyValue: '16%' },
          { nutrient: 'Proteínas', perServing: '26 g', dailyValue: '35%' },
          { nutrient: 'Carbohidratos Totales', perServing: '52 g', dailyValue: '17%' },
          { nutrient: 'Grasas Totales', perServing: '2 g', dailyValue: '4%' },
          { nutrient: 'Sodio', perServing: '120 mg', dailyValue: '5%' },
        ]
      : [
          { nutrient: 'Valor Energético', perServing: '124 kcal = 518 kJ', dailyValue: '6%' },
          { nutrient: 'Proteínas', perServing: '25 g', dailyValue: '33%' },
          { nutrient: 'Carbohidratos Totales', perServing: '2.0 g', dailyValue: '1%' },
          { nutrient: 'Grasas Totales', perServing: '1.5 g', dailyValue: '3%' },
          { nutrient: 'Sodio', perServing: '95 mg', dailyValue: '4%' },
          { nutrient: 'BCAA (Leucina, Isoleucina, Valina)', perServing: '5.5 g', dailyValue: '-' },
          { nutrient: 'L-Glutamina & Precursores', perServing: '4.2 g', dailyValue: '-' },
        ]),
    usageSectionTitle: 'MODO DE PREPARACIÓN & DOSIFICACIÓN',
    usageHeaderTitle: 'MODO DE PREPARACIÓN Y DOSIFICACIÓN RECOMENDADA',
    usageSteps: [
      {
        title: 'Días de Entrenamiento',
        description: isMass
          ? 'Disolver 1 porción (2 scoops) en 350 a 400 ml de agua fría o leche después de entrenar para aportar calorías limpias y proteína.'
          : 'Consumir 1 porción (1 scoop colmado) disuelto en 250 ml a 300 ml de agua fría o leche descremada después de entrenar para optimizar la síntesis proteica.',
      },
      {
        title: 'Días de Descanso',
        description: 'Tomar 1 porción a media mañana o media tarde entre comidas principales para cubrir tu requerimiento diario de proteínas.',
      },
      {
        title: 'Recomendación de Shaker',
        description: 'Colocar primero el líquido y luego el polvo en el shaker. Agitar enérgicamente durante 15 a 20 segundos para lograr una textura homogénea y sin grumos.',
      },
    ],
  };
}
