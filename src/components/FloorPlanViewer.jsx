import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Building2,
  ChevronRight,
  ImageOff,
  Layers,
  Maximize2,
  X
} from 'lucide-react';
import { getApartmentMedia } from '../lib/imageSequences';
import { ImageSequenceScrubber } from './ImageSequenceScrubber';
import { ApartmentInterestForm } from './ApartmentInterestForm';
import { STATUS_CONFIG } from './IsolatedBuildingView';

/**
 * Interactive floor plan and residence inspection panel displayed alongside the
 * isolated 3D building view. Driven strictly by CSV inventory and extensible media config.
 */
export function FloorPlanViewer({
  building,
  selectedFloor,
  floorApartments = [],
  selectedApartmentType = null,
  selectedApartmentId = null,
  selectedApartment = null,
  onSelectApartmentId,
  onClearFloor,
  floorPlanViewMode = '3d',
  onChangeFloorPlanViewMode,
  isInterestFormOpen = false,
  onSetInterestFormOpen,
  isExpanded = false,
  onSetExpanded,
  onFeaturesClick,
  onSubmitEnquiry,
  isCompactLandscape = false
}) {
  // Preserve 3D frame indices across 3D <-> 2D view switches per apartment type
  const frameIndexByTypeRef = useRef(new Map());

  const activeMediaType = selectedApartment?.type ?? selectedApartmentType ?? null;
  const media = useMemo(() => getApartmentMedia(activeMediaType), [activeMediaType]);

  // Default to 3D View whenever a 3D sequence is available
  useEffect(() => {
    if (!selectedApartment) return;
    if (media.has3DSequence && floorPlanViewMode !== '3d' && floorPlanViewMode !== '2d') {
      onChangeFloorPlanViewMode?.('3d');
    }
  }, [selectedApartment, media.has3DSequence, floorPlanViewMode, onChangeFloorPlanViewMode]);

  const handleFrameIndexChange = useCallback(
    (nextIndex) => {
      if (media.sequenceKey) {
        frameIndexByTypeRef.current.set(media.sequenceKey, nextIndex);
      }
    },
    [media.sequenceKey]
  );

  const preservedFrameIndex = media.sequenceKey
    ? frameIndexByTypeRef.current.get(media.sequenceKey) ?? 0
    : 0;

  const statusMeta = selectedApartment
    ? STATUS_CONFIG[selectedApartment.availability] ?? STATUS_CONFIG.unknown
    : null;

  const isSold = selectedApartment?.availability === 'sold';
  const showDualUnitSelector =
    selectedFloor !== null && !selectedApartmentType && floorApartments.length > 1;

  return (
    <>
      <aside
        aria-label="Apartment floor plan explorer"
        onPointerDown={(e) => e.stopPropagation()}
        className={`pointer-events-none relative z-20 flex shrink-0 flex-col ${
          isCompactLandscape
            ? 'h-full w-[44%] min-w-[230px] max-w-[330px] pb-[52px] pl-1 pr-9 pt-[52px]'
            : 'w-full px-2.5 pb-[72px] pt-1 md:h-full md:w-[370px] md:pb-[74px] md:pl-0 md:pr-11 md:pt-[74px] lg:w-[410px] xl:w-[440px]'
        }`}
      >
        <div
          className={`glass-surface pointer-events-auto relative flex flex-col overflow-hidden bg-[#222428]/82 text-white shadow-[0_18px_48px_rgba(0,0,0,0.42)] transition-all duration-200 ${
            isCompactLandscape
              ? 'h-full rounded-2xl'
              : selectedFloor === null
                ? 'rounded-2xl md:h-full md:rounded-3xl'
                : 'h-[48dvh] min-h-[290px] max-h-[440px] rounded-2xl md:h-full md:max-h-none md:rounded-3xl'
          }`}
        >
          {/* 1. Instructional Empty State before a floor is selected */}
          {selectedFloor === null && (
            <div className="flex h-full flex-col items-center justify-center p-4 text-center sm:p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>

              <h2 className="mt-3 text-sm font-semibold tracking-tight text-white sm:text-base">
                Explore your apartment
              </h2>
              <p className="mt-1.5 max-w-[260px] text-xs leading-relaxed text-white/75">
                Select a floor on the building to explore its interactive 3D floor plan.
              </p>

              {selectedApartmentType && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Showing {selectedApartmentType} floors</span>
                </div>
              )}

              <div
                aria-label="Floor availability key"
                className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-full border border-white/12 bg-black/25 px-3.5 py-1.5 text-[11px] font-medium text-white/90"
              >
                {(['available', 'reserved', 'sold']).map((key) => (
                  <span key={key} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: STATUS_CONFIG[key].color }}
                      className="h-2 w-2 rounded-full"
                    />
                    <span>{STATUS_CONFIG[key].label}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 2. Unfiltered Floor (2–17) Multi-Apartment Choice State */}
          {selectedFloor !== null && !selectedApartment && floorApartments.length > 0 && (
            <div className="flex h-full flex-col overflow-hidden p-4 sm:p-5">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/12 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-white sm:text-base">
                    Floor {selectedFloor}
                  </h2>
                  <p className="text-[11px] text-white/70">
                    Choose an apartment to inspect
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClearFloor}
                  aria-label="Close floor selection"
                  title="Close"
                  className="glass-button !h-9 !min-h-[36px] !w-9 !min-w-[36px] rounded-full p-0"
                >
                  <X className="h-4 w-4 text-white" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 flex flex-1 flex-col gap-2.5 overflow-y-auto">
                {floorApartments.map((apt) => {
                  const unitStatus = STATUS_CONFIG[apt.availability] ?? STATUS_CONFIG.unknown;
                  return (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => onSelectApartmentId?.(apt.id)}
                      className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/[0.06] p-3.5 text-left transition duration-150 hover:border-white/35 hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">{apt.type}</span>
                          <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/85">
                            Unit {apt.id}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-white/75">
                          {apt.area.toLocaleString()} sq ft · {apt.bedrooms}{' '}
                          {apt.bedrooms === 1 ? 'Bed' : 'Beds'} · {apt.bathrooms}{' '}
                          {apt.bathrooms === 1 ? 'Bath' : 'Baths'}
                          {apt.powderRooms > 0 ? ` · ${apt.powderRooms} Powder` : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-white">
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: unitStatus.color }}
                            className="h-2 w-2 rounded-full"
                          />
                          {unitStatus.label}
                        </span>
                        <ChevronRight
                          className="h-4 w-4 text-white/60 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Selected Apartment Interactive Viewer */}
          {selectedApartment && (
            <div className="flex h-full min-h-0 flex-col">
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/12 px-3.5 py-2.5 sm:px-4 sm:py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                      {selectedApartment.type}
                    </h2>
                    <span className="text-xs text-white/60">·</span>
                    <span className="text-xs font-medium text-white/90">
                      Floor {selectedApartment.floor}
                    </span>
                    <span className="rounded-md bg-white/12 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {selectedApartment.id}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {statusMeta && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-medium text-white">
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: statusMeta.color }}
                        className="h-2 w-2 rounded-full"
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onClearFloor}
                    aria-label="Close floor plan panel"
                    title="Close"
                    className="glass-button !h-8 !min-h-[32px] !w-8 !min-w-[32px] rounded-full p-0"
                  >
                    <X className="h-4 w-4 text-white" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Dual-unit switcher when floor has both 2BHK and 3BHK and no filter is active */}
              {showDualUnitSelector && (
                <div className="flex shrink-0 items-center gap-1.5 border-b border-white/10 bg-black/20 px-3.5 py-1.5 sm:px-4">
                  <span className="text-[10px] font-medium text-white/60">
                    Floor {selectedFloor}:
                  </span>
                  {floorApartments.map((apt) => {
                    const isUnitActive = apt.id === selectedApartmentId;
                    const unitStatus = STATUS_CONFIG[apt.availability] ?? STATUS_CONFIG.unknown;
                    return (
                      <button
                        key={apt.id}
                        type="button"
                        onClick={() => onSelectApartmentId?.(apt.id)}
                        aria-pressed={isUnitActive}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                          isUnitActive
                            ? 'bg-white text-[#292B2E]'
                            : 'bg-white/10 text-white/80 hover:bg-white/20'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: unitStatus.color }}
                          className="h-1.5 w-1.5 rounded-full"
                        />
                        {apt.type} ({apt.id})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* View mode segmented toggle: 3D View | 2D Plan */}
              <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pt-2 sm:px-4 sm:pt-2.5">
                <div
                  role="tablist"
                  aria-label="Floor plan view mode"
                  className="inline-flex rounded-full border border-white/15 bg-black/30 p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={floorPlanViewMode === '3d'}
                    onClick={() => onChangeFloorPlanViewMode?.('3d')}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      floorPlanViewMode === '3d'
                        ? 'bg-white text-[#292B2E] shadow-xs'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    3D View
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={floorPlanViewMode === '2d'}
                    onClick={() => onChangeFloorPlanViewMode?.('2d')}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      floorPlanViewMode === '2d'
                        ? 'bg-white text-[#292B2E] shadow-xs'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    2D Plan
                  </button>
                </div>

                {(floorPlanViewMode === '2d' ? Boolean(media.floorPlanUrl) : media.has3DSequence) && (
                  <button
                    type="button"
                    onClick={() => onSetExpanded?.(true)}
                    aria-label="Expand floor plan view"
                    title="Expand"
                    className="glass-button !h-7 !min-h-[28px] !w-7 !min-w-[28px] rounded-full border border-white/15 p-0"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Main Visual Stage (3D Sequence Scrubber or Static 2D Plan) */}
              <div className="relative mx-3 mt-2 min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/12 bg-[#16181B] sm:mx-4">
                {/* Keep 3D scrubber mounted across 3D <-> 2D toggles so frame state & cache stay instant */}
                {media.has3DSequence && (
                  <div
                    className={`absolute inset-0 transition-opacity duration-200 ${
                      floorPlanViewMode === '3d'
                        ? 'pointer-events-auto opacity-100'
                        : 'pointer-events-none opacity-0'
                    }`}
                    aria-hidden={floorPlanViewMode !== '3d'}
                  >
                    <ImageSequenceScrubber
                      key={media.sequenceKey}
                      sequenceKey={media.sequenceKey}
                      frames={media.frames}
                      initialFrameIndex={preservedFrameIndex}
                      onFrameIndexChange={handleFrameIndexChange}
                      disabled={floorPlanViewMode !== '3d'}
                      alt={`${selectedApartment.type} Unit ${selectedApartment.id} 3D floor plan`}
                    />
                  </div>
                )}

                {floorPlanViewMode === '3d' && !media.has3DSequence && (
                  <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/8 text-white/80">
                      <Layers className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="mt-2.5 text-xs font-semibold text-white">
                      3D preview coming soon
                    </p>
                    <p className="mt-1 max-w-[220px] text-[11px] text-white/65">
                      Interactive 3D views for {selectedApartment.type} residences will be available shortly.
                    </p>
                    {media.floorPlanUrl && (
                      <button
                        type="button"
                        onClick={() => onChangeFloorPlanViewMode?.('2d')}
                        className="mt-3 cursor-pointer rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-white/20"
                      >
                        View 2D Plan
                      </button>
                    )}
                  </div>
                )}

                {floorPlanViewMode === '2d' && (
                  <div className="flex h-full w-full items-center justify-center bg-white p-2.5 transition-opacity duration-200 sm:p-3">
                    {media.floorPlanUrl ? (
                      <img
                        src={media.floorPlanUrl}
                        alt={`${selectedApartment.type} Unit ${selectedApartment.id} 2D floor plan`}
                        draggable={false}
                        className="max-h-full max-w-full select-none object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 text-neutral-400">
                        <ImageOff className="h-6 w-6" aria-hidden="true" />
                        <span className="text-xs font-medium">2D floor plan unavailable</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Specifications & CTA Footer */}
              <div className="shrink-0 space-y-2.5 p-3.5 pt-2.5 sm:p-4 sm:pt-3">
                <dl className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-center sm:grid-cols-4">
                  <div>
                    <dt className="text-[10px] text-white/55">Area</dt>
                    <dd className="text-xs font-semibold text-white">
                      {selectedApartment.area.toLocaleString()} sq ft
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-white/55">Bedrooms</dt>
                    <dd className="text-xs font-semibold text-white">
                      {selectedApartment.bedrooms}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-white/55">Bathrooms</dt>
                    <dd className="text-xs font-semibold text-white">
                      {selectedApartment.bathrooms}
                    </dd>
                  </div>
                  {selectedApartment.powderRooms > 0 ? (
                    <div className="col-span-3 border-t border-white/10 pt-1 sm:col-span-1 sm:border-t-0 sm:pt-0">
                      <dt className="text-[10px] text-white/55">Powder Room</dt>
                      <dd className="text-xs font-semibold text-white">
                        {selectedApartment.powderRooms}
                      </dd>
                    </div>
                  ) : (
                    <div className="hidden sm:block">
                      <dt className="text-[10px] text-white/55">Status</dt>
                      <dd className="text-xs font-semibold text-white">
                        {statusMeta?.label}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="flex items-center gap-2">
                  {/* Future extension button: intentionally opens no modal/page yet */}
                  <button
                    type="button"
                    onClick={() => onFeaturesClick?.(selectedApartment)}
                    className="glass-button !min-h-[40px] shrink-0 rounded-xl border border-white/20 px-3.5 text-xs font-medium text-white"
                  >
                    Features
                  </button>

                  <button
                    type="button"
                    onClick={() => onSetInterestFormOpen?.(true)}
                    className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-xl bg-white px-3.5 text-center text-xs font-semibold text-[#292B2E] shadow-md transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-white active:scale-[0.98]"
                  >
                    {isSold ? 'Enquire About Similar Apartments' : 'Express Interest'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Enquiry Form Overlay anchored inside viewer */}
          {isInterestFormOpen && selectedApartment && (
            <ApartmentInterestForm
              building={building}
              apartment={selectedApartment}
              onSubmitEnquiry={onSubmitEnquiry}
              onClose={() => onSetInterestFormOpen?.(false)}
            />
          )}
        </div>
      </aside>

      {/* Optional Lightbox Expand Modal for detailed 2D / 3D inspection */}
      {isExpanded && selectedApartment && (
        <div
          data-no-scrub="true"
          role="dialog"
          aria-modal="true"
          aria-label={`Expanded ${selectedApartment.type} Unit ${selectedApartment.id} floor plan`}
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm sm:p-6"
        >
          <div className="glass-surface flex h-[86dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[#181A1D]/95 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-white/12 px-5 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <span>
                  {selectedApartment.type} · Floor {selectedApartment.floor} · Unit{' '}
                  {selectedApartment.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSetExpanded?.(false)}
                aria-label="Close expanded floor plan"
                title="Close"
                className="glass-button !h-9 !min-h-[36px] !w-9 !min-w-[36px] rounded-full p-0"
              >
                <X className="h-4 w-4 text-white" aria-hidden="true" />
              </button>
            </div>

            <div className="relative min-h-0 flex-1 bg-black">
              {floorPlanViewMode === '2d' ? (
                <div className="flex h-full w-full items-center justify-center bg-white p-6">
                  {media.floorPlanUrl ? (
                    <img
                      src={media.floorPlanUrl}
                      alt={`${selectedApartment.type} Unit ${selectedApartment.id} 2D floor plan`}
                      draggable={false}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-sm text-neutral-500">2D floor plan unavailable</span>
                  )}
                </div>
              ) : media.has3DSequence ? (
                <ImageSequenceScrubber
                  key={`expanded-${media.sequenceKey}`}
                  sequenceKey={media.sequenceKey}
                  frames={media.frames}
                  initialFrameIndex={preservedFrameIndex}
                  onFrameIndexChange={handleFrameIndexChange}
                  alt={`${selectedApartment.type} Unit ${selectedApartment.id} expanded 3D floor plan`}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-white/70">
                  3D preview coming soon
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
