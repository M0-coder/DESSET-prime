// Exact approved Company-02 institutional route inventory. No browser runtime dependency.
export const companyRoutes=Object.freeze(["mensaje-direccion","perfil-corporativo","mision-vision-valores","principios","gobierno-corporativo","historia","inversores"]);
export const companyDirectoryRoutes=Object.freeze(companyRoutes.filter(name=>name!=="inversores"));
export const companyFiles=Object.freeze(companyRoutes.map(name=>name+".html"));
export const companyCss="styles-company.css";
export const companyTitles=Object.freeze({"mensaje-direccion":"Mensaje de la dirección","perfil-corporativo":"Perfil corporativo","mision-vision-valores":"Misión, visión y valores","principios":"Principios de actuación","gobierno-corporativo":"Gobierno y responsabilidad","historia":"Historia corporativa","inversores":"Relaciones con inversores"});
