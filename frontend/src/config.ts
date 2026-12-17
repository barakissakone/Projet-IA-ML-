// Chaque service s'active dans .env.local quand l'API correspondante est prête.
export const ESTIMATION_READY = import.meta.env.VITE_ESTIMATION_READY === 'true'
export const MARKET_READY = import.meta.env.VITE_MARKET_READY === 'true'
export const MODELS_READY = import.meta.env.VITE_MODELS_READY === 'true'
