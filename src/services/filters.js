import React, { useState, useEffect } from 'react';
import { connect } from 'react-redux';
import { setDatasetParams } from '@/providers/datasets-provider/actions';
import {
  setMapSettings,
  setFilterInteractions,
  clearFilterInteractions,
  setParamInteractions,
  clearParamInteractions,
  setBoundaryData
} from '@/components/map/actions';
import { buildParamInteractionsFromBoundary } from '@/utils/params';
import { fetchAdminBoundariesFromStore } from '@/utils/boundary-utils';
import { selectBoundaryData } from '@/components/map/selectors';

const selectInitialBbox = (state) => state.map?.data?.initialBbox || null;
import debounce from 'lodash/debounce';
import isEqual from 'lodash/isEqual';
import '@/styles/filters.css';

const FilterItem = ({ label, onClear }) => (
  <div className="filter-item">
    <span>{label}</span>
    <button onClick={onClear} className="filter-clear">×</button>
  </div>
);

// Generic boundary selector component that follows DRY principle
const BoundarySelector = ({
  adminLevel,
  parentCode,
  selectedBoundary,
  placeholder,
  onChange,
  onClear,
  boundaryData,
  setBoundaryData,
  showOnlyIfParent = false
}) => {
  const [boundaries, setBoundaries] = useState([]);

  useEffect(() => {
    const loadBoundaries = async () => {
      if (showOnlyIfParent && !parentCode) {
        setBoundaries([]);
        return;
      }

      const data = await fetchAdminBoundariesFromStore(
        adminLevel,
        parentCode || '',
        true,
        boundaryData,
        setBoundaryData
      );
      setBoundaries(data);
    };
    loadBoundaries();
  }, [adminLevel, parentCode, boundaryData, setBoundaryData, showOnlyIfParent]);

  const availableBoundaries = boundaries.filter(boundary =>
    !selectedBoundary || boundary.code !== selectedBoundary.code
  );

  if (showOnlyIfParent && !parentCode) return null;

  return (
    <div className="filter-container">
      {selectedBoundary && (
        <FilterItem
          label={selectedBoundary.name}
          onClear={onClear}
        />
      )}
      <select
        value=""
        onChange={(e) => {
          const selected = boundaries.find(b => b.code === e.target.value);
          onChange(selected);
        }}
      >
        <option value="">{placeholder}</option>
        {availableBoundaries.map(boundary => (
          <option key={boundary.code} value={boundary.code}>
            {boundary.name}
          </option>
        ))}
      </select>
    </div>
  );
};

// Convenience wrappers for better readability
export const CountrySelector = (props) => (
  <BoundarySelector
    adminLevel={null}
    parentCode=""
    selectedBoundary={props.selectedCountry}
    placeholder="+ Select country"
    {...props}
  />
);

export const SubBorderSelector = ({ country, selectedSubBorder, ...props }) => (
  <BoundarySelector
    adminLevel={0}
    parentCode={country?.code}
    selectedBoundary={selectedSubBorder}
    placeholder="+ Select sub-border"
    showOnlyIfParent={true}
    {...props}
  />
);

export const LowerBorderSelector = ({ subBorder, selectedLowerBorder, ...props }) => (
  <BoundarySelector
    adminLevel={1}
    parentCode={subBorder?.code}
    selectedBoundary={selectedLowerBorder}
    placeholder="+ Select lower border"
    showOnlyIfParent={true}
    {...props}
  />
);

export const FilterPanel = ({
  isOpen,
  onToggle,
  selectedCountry,
  selectedSubBorder,
  selectedLowerBorder,
  onCountryChange,
  onSubBorderChange,
  onLowerBorderChange,
  onClearCountry,
  onClearSubBorder,
  onClearLowerBorder
}) => {
  // Pre-fetch countries with bbox on mount
  const [countries, setCountries] = useState([]);
  const [subBorders, setSubBorders] = useState([]);
  const [lowerBorders, setLowerBorders] = useState([]);

  useEffect(() => {
    const loadCountries = async () => {
      const data = await fetchAdminBoundaries(null, '', true);
      setCountries(data);
    };
    loadCountries();
  }, []);

  useEffect(() => {
    const loadSubBorders = async () => {
      if (selectedCountry?.code) {
        const data = await fetchAdminBoundaries(0, selectedCountry.code, true);
        setSubBorders(data);
      } else {
        setSubBorders([]);
      }
    };
    loadSubBorders();
  }, [selectedCountry]);

  useEffect(() => {
    const loadLowerBorders = async () => {
      if (selectedSubBorder?.code) {
        const data = await fetchAdminBoundaries(1, selectedSubBorder.code, true);
        setLowerBorders(data);
      } else {
        setLowerBorders([]);
      }
    };
    loadLowerBorders();
  }, [selectedSubBorder]);

  return (
    <div className="filter-section">
      <button className="filter-toggle" onClick={onToggle}>
        <span>Filters</span>
        <span>{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="filter-panel">
          <h3>FILTER BY COUNTRY</h3>
          <CountrySelector
            selectedCountry={selectedCountry}
            onChange={onCountryChange}
            onClear={onClearCountry}
          />

          {selectedCountry && (
            <>
              <h3>FILTER BY SUB BORDER</h3>
              <SubBorderSelector
                country={selectedCountry}
                selectedSubBorder={selectedSubBorder}
                onChange={onSubBorderChange}
                onClear={onClearSubBorder}
              />
            </>
          )}

          {selectedSubBorder && (
            <>
              <h3>FILTER BY LOWER BORDER</h3>
              <LowerBorderSelector
                subBorder={selectedSubBorder}
                selectedLowerBorder={selectedLowerBorder}
                onChange={onLowerBorderChange}
                onClear={onClearLowerBorder}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};

const BOUNDARY_CONFIG = {
  country: {
    level: '0',
    borderLevel: '1',
    stateKey: 'selectedCountry',
    parentKey: null,
    nextLevel: 'subBorder'
  },
  subBorder: {
    level: '1',
    borderLevel: '1',
    stateKey: 'selectedSubBorder',
    parentKey: 'selectedCountry',
    nextLevel: 'lowerBorder'
  },
  lowerBorder: {
    level: '2',
    borderLevel: '2',
    stateKey: 'selectedLowerBorder',
    parentKey: 'selectedSubBorder',
    nextLevel: null
  }
};

class FilterPanelContainerComponent extends React.Component {
  handleBoundaryChange = async (boundaryType, boundary) => {
    const config = BOUNDARY_CONFIG[boundaryType];
    if (!config) return;

    const currentBoundary = this.props.filterInteractions[config.stateKey];
    if (currentBoundary?.code === boundary?.code) return;

    // Clear lower level boundaries
    const newFilterState = {};
    Object.keys(BOUNDARY_CONFIG).forEach(key => {
      if (this.shouldClearBoundary(key, boundaryType)) {
        newFilterState[BOUNDARY_CONFIG[key].stateKey] = null;
      }
    });

    newFilterState[config.stateKey] = boundary;

    // Update centralized filter state
    this.props.setFilterInteractions(newFilterState);

    // Update param interactions in Redux using consolidated utility
    const paramInteractions = buildParamInteractionsFromBoundary(
      boundary,
      config.level,
      config.borderLevel
    );
    this.props.setParamInteractions(paramInteractions);

    if (boundary?.bbox) {
      await this.fitMapToBounds(boundary.bbox);
    }
  };

  clearBoundary = async (boundaryType) => {
    const config = BOUNDARY_CONFIG[boundaryType];
    if (!config) return;

    const newFilterState = {};
    Object.keys(BOUNDARY_CONFIG).forEach(key => {
      const keyConfig = BOUNDARY_CONFIG[key];
      const keyLevel = parseInt(keyConfig.level);
      const clearLevel = parseInt(config.level);

      if (keyLevel >= clearLevel) {
        newFilterState[keyConfig.stateKey] = null;
      }
    });

    // Update centralized filter state
    this.props.setFilterInteractions(newFilterState);

    const fallbackConfig = this.findHighestExistingBoundaryConfig(boundaryType);

    if (fallbackConfig) {
      // Update to parent boundary params using consolidated utility
      const paramInteractions = buildParamInteractionsFromBoundary(
        fallbackConfig.boundary,
        fallbackConfig.level,
        fallbackConfig.borderLevel
      );
      this.props.setParamInteractions(paramInteractions);

      if (fallbackConfig.boundary?.bbox) {
        await this.fitMapToBounds(fallbackConfig.boundary.bbox);
      }
    } else {
      // Reset all params to defaults (will restore initial CMS params if they exist)
      this.props.clearParamInteractions();

      // If there's an initial bbox from CMS, fit to it; otherwise use default view
      const { initialBbox } = this.props;
      if (initialBbox && initialBbox.length === 4) {
        await this.fitMapToFormattedBounds(initialBbox);
      } else {
        await this.resetToDefaultView();
      }
    }
  };

  shouldClearBoundary = (boundaryKey, changedBoundaryType) => {
    const changedLevel = this.getBoundaryLevel(changedBoundaryType);
    const currentLevel = this.getBoundaryLevel(boundaryKey);
    return currentLevel > changedLevel;
  };

  getBoundaryLevel = (boundaryType) => {
    const config = BOUNDARY_CONFIG[boundaryType];
    return config ? parseInt(config.level) : -1;
  };

  findHighestExistingBoundaryConfig = (clearedBoundaryType) => {
    const clearedLevel = this.getBoundaryLevel(clearedBoundaryType);

    for (let level = clearedLevel - 1; level >= 0; level--) {
      const boundaryType = this.getBoundaryTypeByLevel(level.toString());
      if (boundaryType && this.props.filterInteractions[BOUNDARY_CONFIG[boundaryType].stateKey]) {
        return {
          ...BOUNDARY_CONFIG[boundaryType],
          boundary: this.props.filterInteractions[BOUNDARY_CONFIG[boundaryType].stateKey]
        };
      }
    }

    return null;
  };

  getBoundaryTypeByLevel = (level) => {
    return Object.keys(BOUNDARY_CONFIG).find(
      key => BOUNDARY_CONFIG[key].level === level
    );
  };

  resetToDefaultView = async () => {
    const { setMapSettings } = this.props;
    const centerLng = 36.84;
    const centerLat = 5.73;
    const zoom = 3.8;

    setMapSettings({
      center: { lat: centerLat, lng: centerLng },
      zoom: zoom,
      transitionDuration: 1000,
      canBound: false
    });
  };

  fitMapToBounds = async (bbox) => {
    const { setMapSettings } = this.props;
    if (!bbox) return;

    const formattedBbox = [bbox.left, bbox.bottom, bbox.right, bbox.top];

    // Always fit to bounds when called
    setMapSettings({
      canBound: true,
      bbox: formattedBbox,
      transitionDuration: 800
    });

    // Reset canBound after transition completes
    setTimeout(() => {
      setMapSettings({ canBound: false });
    }, 900);
  };

  fitMapToFormattedBounds = async (formattedBbox) => {
    const { setMapSettings } = this.props;
    if (!formattedBbox || formattedBbox.length !== 4) return;

    // Always fit to bounds when called
    setMapSettings({
      canBound: true,
      bbox: formattedBbox,
      transitionDuration: 800
    });

    // Reset canBound after transition completes
    setTimeout(() => {
      setMapSettings({ canBound: false });
    }, 900);
  };

  render() {
    const { selectedCountry, selectedSubBorder, selectedLowerBorder } = this.props.filterInteractions;
    const { boundaryData, setBoundaryData } = this.props;

    return (
      <div className="filter-panel-container">
        <div className="filter-grid">
          <div className="filter-column">
            <h3>Country</h3>
            <CountrySelector
              selectedCountry={selectedCountry}
              onChange={(country) => this.handleBoundaryChange('country', country)}
              onClear={() => this.clearBoundary('country')}
              boundaryData={boundaryData}
              setBoundaryData={setBoundaryData}
            />
          </div>

          {selectedCountry && (
            <div className="filter-column">
              <h3>Sub Border</h3>
              <SubBorderSelector
                country={selectedCountry}
                selectedSubBorder={selectedSubBorder}
                onChange={(subBorder) => this.handleBoundaryChange('subBorder', subBorder)}
                onClear={() => this.clearBoundary('subBorder')}
                boundaryData={boundaryData}
                setBoundaryData={setBoundaryData}
              />
            </div>
          )}

          {selectedSubBorder && (
            <div className="filter-column">
              <h3>Lower Border</h3>
              <LowerBorderSelector
                subBorder={selectedSubBorder}
                selectedLowerBorder={selectedLowerBorder}
                onChange={(lowerBorder) => this.handleBoundaryChange('lowerBorder', lowerBorder)}
                onClear={() => this.clearBoundary('lowerBorder')}
                boundaryData={boundaryData}
                setBoundaryData={setBoundaryData}
              />
            </div>
          )}
        </div>
      </div>
    );
  }
}

const mapStateToProps = (state) => ({
  stateBbox: state.map?.settings?.bbox || [],
  filterInteractions: state.map?.data?.filterInteractions || {
    selectedCountry: null,
    selectedSubBorder: null,
    selectedLowerBorder: null,
  },
  boundaryData: selectBoundaryData(state),
  initialBbox: selectInitialBbox(state)
});

const mapDispatchToProps = {
  setDatasetParams,
  setMapSettings,
  setFilterInteractions,
  clearFilterInteractions,
  setParamInteractions,
  clearParamInteractions,
  setBoundaryData
};

export const FilterPanelContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(FilterPanelContainerComponent);