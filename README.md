# Portal web institucional – GEOLab

Agencia Espacial del Paraguay (AEP) | GEOLab, Laboratorio de Observación de la Tierra y Sistemas de Información Geográfica.

Portal web institucional orientado a centralizar y difundir los proyectos, aplicaciones geoespaciales, actividades, programas de formación y productos desarrollados por el laboratorio.

## Desarrollo y finalidad

El portal surge de la migración del sitio institucional de ArcGIS Hub hacia un desarrollo web propio, con el objetivo de ampliar las capacidades de personalización, administración de contenidos y gestión de accesos.

[Acceder al portal web institucional](https://geolabaep.github.io/hub_geolab./)

## Funcionalidades

- Visualización y clasificación de proyectos geoespaciales.
- Gestión de contenidos mediante un editor visual (CMS).
- Administración de usuarios, roles y permisos.
- Acceso diferenciado a proyectos públicos y restringidos.
- Gestión de integrantes, pasantes e indicadores institucionales.
- Diseño adaptable a computadoras, tablets y dispositivos móviles.

## Tecnologías e infraestructura

- **Visual Studio Code:** entorno de desarrollo y mantenimiento del código fuente.
- **HTML, CSS y JavaScript:** estructura, diseño y funcionalidades del sitio web.
- **Supabase y PostgreSQL:** almacenamiento de datos, autenticación y gestión de contenidos.
- **Row Level Security (RLS):** control de acceso a la información mediante políticas de seguridad.
- **GitHub:** almacenamiento y control de versiones del código fuente.
- **GitHub Pages:** alojamiento y publicación del portal web.

## Administración y seguridad

El sistema contempla tres perfiles de acceso: visitante, miembro y administrador. Los contenidos dinámicos se gestionan mediante Supabase, permitiendo realizar actualizaciones desde la interfaz web sin modificar directamente el
