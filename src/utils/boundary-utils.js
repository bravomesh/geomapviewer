// Utility functions for boundary data management with Redux 

export const generateBoundaryKey = (adminLevel, unitId) => {
  return `${adminLevel ?? 'all'}_${unitId || 'none'}`;
};

export const fetchAdminBoundariesFromStore = async (adminLevel, unitId, withBbox, boundaryData, setBoundaryData) => {
  const key = generateBoundaryKey(adminLevel, unitId);

  // Check if data exists in Redux store
  if (boundaryData[key]) {
    return boundaryData[key];
  }

  // Fetch from API
  try {
    let url = process.env.NEXT_PUBLIC_ADMIN_BOUNDARY_API;
    const params = new URLSearchParams();
    if (adminLevel !== null) params.append('admin_level', adminLevel);
    if (unitId) params.append('unit_id', unitId);
    if (withBbox) params.append('with_bbox', 'true');
    if ([...params].length) url += `?${params.toString()}`;

    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch admin boundaries');
    const data = await response.json();

    // Store in Redux
    setBoundaryData({ key, data });

    return data;
  } catch (error) {
    console.error('Error fetching admin boundaries:', error);
    return [];
  }
};
