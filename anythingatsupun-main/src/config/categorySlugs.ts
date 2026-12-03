// Keep established frontend URLs while using the restored backend taxonomy.
export const wooCategorySlug=(slug:string)=>({camy:'camy_products',watches:'wrist-watches'}[slug]||slug);
