export const PARAMS_CONFIG = {
  tileserv: {
    urlPattern: '/tileserv',
    defaultParams: {
      unit_id: '',
      admin_level: '0',
      project_name: 'Admin',
      border_level: '0'
    }
  },
  mapcache: {
    urlPattern: '/mapcache',
    defaultParams: {
      MASK_AREA: 'Admin',
      MASK_UNIT_ID: '',
      MASK_ADMIN_LEVEL: '0'
    }
  }
};

export const getDefaultParamInteractions = () => ({
  tileserv: { ...PARAMS_CONFIG.tileserv.defaultParams },
  mapcache: { ...PARAMS_CONFIG.mapcache.defaultParams }
});

export const buildTileservParams = (boundaryParams) => ({
  unit_id: boundaryParams?.unit_id || '',
  admin_level: boundaryParams?.admin_level || '0',
  project_name: boundaryParams?.project_name || 'Admin',
  border_level: boundaryParams?.border_level || '0'
});

export const buildMapcacheParams = (boundaryParams, mapcacheParams = {}) => ({
  MASK_AREA: mapcacheParams?.MASK_AREA || boundaryParams?.project_name || 'Admin',
  MASK_UNIT_ID: mapcacheParams?.MASK_UNIT_ID || boundaryParams?.unit_id || '',
  MASK_ADMIN_LEVEL: mapcacheParams?.MASK_ADMIN_LEVEL || boundaryParams?.admin_level || '0'
});

export const buildParamInteractionsFromBoundary = (boundary, adminLevel, borderLevel = '0', projectName = 'Admin') => {
  return {
    tileserv: buildTileservParams({
      unit_id: boundary?.code || '',
      admin_level: adminLevel,
      project_name: projectName,
      border_level: borderLevel
    }),
    mapcache: buildMapcacheParams({
      unit_id: boundary?.code || '',
      admin_level: adminLevel,
      project_name: projectName
    })
  };
};

export const extractParamsFromUrl = (url) => {
  if (!url) return null;

  try {
    // Check if URL has query parameters
    const queryIndex = url.indexOf('?');
    if (queryIndex === -1) return null;

    const queryString = url.substring(queryIndex + 1);
    const params = {};

    const searchParams = new URLSearchParams(queryString);
    searchParams.forEach((value, key) => {
      params[key] = value;
    });

    return Object.keys(params).length > 0 ? params : null;
  } catch (e) {
    return null;
  }
};

export const extractParamsFromLayers = (layers) => {
  if (!layers || !layers.length) return null;

  for (const layer of layers) {
    const tiles = layer.layerConfig?.source?.tiles?.[0];
    if (!tiles) continue;

    const paramType = tiles.includes('/tileserv') ? 'tileserv' :
                      tiles.includes('/mapcache') ? 'mapcache' : null;

    if (!paramType) continue;

    const extractedParams = extractParamsFromUrl(tiles);
    if (extractedParams) {
      if (paramType === 'tileserv') {
        return {
          tileserv: buildTileservParams(extractedParams),
          mapcache: buildMapcacheParams(extractedParams)
        };
      }
      //Note: If mapcache has params uncomment
        // else if (paramType === 'mapcache') {
        //   return {
        //     tileserv: buildTileservParams({
        //       unit_id: extractedParams.MASK_UNIT_ID,
        //       admin_level: extractedParams.MASK_ADMIN_LEVEL,
        //       project_name: extractedParams.MASK_AREA,
        //       border_level: '0'
        //     }),
        //     mapcache: buildMapcacheParams({}, extractedParams)
        //   };
        // }
    }
  }

  return null;
};
