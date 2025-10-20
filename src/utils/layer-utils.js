//Function to fetch boundaries and bbox in one call
export const fetchAdminBoundaries = async (admin_level = null, unit_id = '', with_bbox = true) => {
  try {
    let url = process.env.NEXT_PUBLIC_ADMIN_BOUNDARY_API || 'https://droughtwatch.icpac.net/eadw-api/settings/admin-boundary/';
    const params = new URLSearchParams();
    if (admin_level !== null) params.append('admin_level', admin_level);
    if (unit_id) params.append('unit_id', unit_id);
    if (with_bbox) params.append('with_bbox', 'true');
    if ([...params].length) url += `?${params.toString()}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch admin boundaries');
    return await response.json();
  } catch (error) {
    console.error('Error fetching admin boundaries:', error);
    return [];
  }
};

const detectParamType = (url) => {
  if (!url) return null;
  if (url.includes('/tileserv')) return 'tileserv';
  if (url.includes('/mapcache')) return 'mapcache';
  return null;
};

const appendParamsToUrl = (url, params) => {
  const [baseUrl, existingQuery = ''] = url.split('?');

  const existingParams = {};
  if (existingQuery) {
    const searchParams = new URLSearchParams(existingQuery);
    searchParams.forEach((value, key) => {
      existingParams[key] = value;
    });
  }

  // Merge with new params, overwriting existing keys
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      existingParams[key] = `{${key}}`;
    }
  });

  const queryParts = Object.entries(existingParams).map(([key, value]) => `${key}=${value}`);
  const finalQuery = queryParts.join('&');

  return finalQuery ? `${baseUrl}?${finalQuery}` : baseUrl;
};

export const processLayers = (layers, paramInteractions, mapSide) => {
  const filteredLayers = mapSide
    ? layers.filter(l => (l.mapSide && l.mapSide === mapSide) || l.isBoundary)
    : layers;

  // Check if we have any param interactions (from user interaction or initial CMS data)
  const hasParamInteractions = paramInteractions?.tileserv?.unit_id ||
                               paramInteractions?.mapcache?.MASK_UNIT_ID;

  return filteredLayers.map(layer => {
    const tiles = layer.layerConfig?.source?.tiles?.[0] || '';
    const newLayer = { ...layer };
    if (!tiles) {
      return newLayer;
    }

    const layerParams = layer.params || {};

    // Detect param type
    const paramType = detectParamType(tiles);

    // Build combined params
    let combinedParams = { ...layerParams };

    // If it's a param type and we have param interactions, add param interactions
    if (paramType && paramInteractions[paramType] && hasParamInteractions) {
      combinedParams = { ...layerParams, ...paramInteractions[paramType] };
    }

    // Apply combined params to URL if there are any
    if (Object.keys(combinedParams).length > 0) {
      const updatedTiles = appendParamsToUrl(tiles, combinedParams);

      newLayer.params = combinedParams;
      newLayer.layerConfig = {
        ...newLayer.layerConfig,
        source: {
          ...newLayer.layerConfig.source,
          tiles: [updatedTiles]
        }
      };
    }

    return newLayer;
  });
};