'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AMENITY_ALIASES,
  AMENITY_CATEGORIES,
  CITY_IMAGES,
  getCategoriesForType,
  Property,
  PropertyType,
} from '@/lib/constants';
import { DestinationItem } from '@/lib/destinations';

interface PropertyFormModalProps {
  open: boolean;
  editingProperty: Property | null;
  destinations: DestinationItem[];
  customAmenities: Record<string, string[]>;
  deletedCategories?: string[];
  onCustomAmenityAdded: (category: string, name: string) => void;
  onCustomCategoryDeleted: (category: string) => void;
  onClose: () => void;
  onSaved: (property: Property, isEdit: boolean) => void;
  onToast: (message: string) => void;
}

export default function PropertyFormModal({
  open,
  editingProperty,
  destinations,
  customAmenities,
  deletedCategories = [],
  onCustomAmenityAdded,
  onCustomCategoryDeleted,
  onClose,
  onSaved,
  onToast,
}: PropertyFormModalProps) {
  const mergedLibrary = useMemo(() => {
    const deletedSet = new Set(
      deletedCategories.map((c) => c.toLowerCase())
    );
    const map: Record<string, string[]> = {};
    Object.entries(AMENITY_CATEGORIES).forEach(([cat, items]) => {
      if (!deletedSet.has(cat.toLowerCase())) {
        map[cat] = [...items];
      }
    });
    Object.entries(customAmenities).forEach(([cat, extra]) => {
      if (deletedSet.has(cat.toLowerCase())) return;
      if (!map[cat]) map[cat] = [];
      extra.forEach((item) => {
        if (!map[cat].some((x) => x.toLowerCase() === item.toLowerCase())) {
          map[cat].push(item);
        }
      });
    });
    return map;
  }, [customAmenities, deletedCategories]);

  const initialSelection = useMemo(() => {
    const allItems = new Set(Object.values(mergedLibrary).flat());
    const chosen: string[] = [];
    const extras: string[] = [];
    (editingProperty?.amenities || []).forEach((raw) => {
      const trimmed = String(raw).trim();
      if (!trimmed) return;
      const aliased = AMENITY_ALIASES[trimmed.toLowerCase()] || trimmed;
      const exact = Array.from(allItems).find(
        (x) => x.toLowerCase() === aliased.toLowerCase()
      );
      if (exact) {
        if (!chosen.includes(exact)) chosen.push(exact);
      } else if (!extras.includes(trimmed)) {
        extras.push(trimmed);
      }
    });
    return { chosen, extras };
  }, [editingProperty, mergedLibrary]);

  const [name, setName] = useState(editingProperty?.name || '');
  const [type, setType] = useState<PropertyType>(
    editingProperty?.type || 'Villa'
  );
  const [city, setCity] = useState(editingProperty?.city || '');
  const [category, setCategory] = useState(editingProperty?.category || '');
  const [status, setStatus] = useState<'Active' | 'Inactive'>(
    editingProperty
      ? editingProperty.active
        ? 'Active'
        : 'Inactive'
      : 'Active'
  );
  const [description, setDescription] = useState(
    editingProperty?.description || ''
  );

  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    initialSelection.chosen
  );
  const [extraAmenities] = useState<string[]>(initialSelection.extras);
  const [amenitySearch, setAmenitySearch] = useState('');
  const [customCategory, setCustomCategory] = useState(
    Object.keys(AMENITY_CATEGORIES)[0]
  );
  const [newCategoryName, setNewCategoryName] = useState('');
  const [customName, setCustomName] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);

  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [selectedPdf, setSelectedPdf] = useState<File | null>(null);
  const [pdfRemoved, setPdfRemoved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const photoPreviews = useMemo(() => {
    if (selectedPhotos.length > 0) {
      return selectedPhotos.map((file) => ({
        src: URL.createObjectURL(file),
        alt: file.name,
        isObjectUrl: true,
      }));
    }
    return (editingProperty?.images || []).map((src, idx) => ({
      src,
      alt: `Property image ${idx + 1}`,
      isObjectUrl: false,
    }));
  }, [selectedPhotos, editingProperty]);

  useEffect(() => {
    return () => {
      photoPreviews.forEach((p) => {
        if (p.isObjectUrl) URL.revokeObjectURL(p.src);
      });
    };
  }, [photoPreviews]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const categories = getCategoriesForType(type);

  const handleTypeChange = (nextType: PropertyType) => {
    setType(nextType);
    const valid = getCategoriesForType(nextType);
    if (!valid.includes(category)) {
      setCategory('');
    }
  };

  const toggleAmenity = (item: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleDeleteCustomCategory = async (categoryName: string) => {
    setDeletingCategory(categoryName);
    try {
      const res = await fetch('/api/amenities', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: categoryName }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || 'Could not delete category.');
        return;
      }
      const deletedItems = new Set(
        (mergedLibrary[categoryName] || []).map((i) => i.toLowerCase())
      );
      setSelectedAmenities((prev) =>
        prev.filter((item) => !deletedItems.has(item.toLowerCase()))
      );
      if (customCategory === categoryName) {
        setCustomCategory(Object.keys(AMENITY_CATEGORIES)[0]);
      }
      onCustomCategoryDeleted(data.category || categoryName);
      onToast(`Deleted "${data.category || categoryName}" category.`);
    } catch {
      onToast('Could not delete category.');
    } finally {
      setDeletingCategory(null);
    }
  };

  const handleAddCustomAmenity = async () => {
    const targetCategory =
      customCategory === '__NEW__'
        ? newCategoryName.trim().replace(/\s+/g, ' ')
        : customCategory;
    if (!targetCategory || targetCategory.length < 2) {
      onToast('Enter a category name (at least 2 characters).');
      return;
    }
    const clean = customName.trim().replace(/\s+/g, ' ');
    if (!clean) {
      onToast('Enter an amenity name first.');
      return;
    }
    if (addingCustom) return;
    setAddingCustom(true);
    try {
      const res = await fetch('/api/amenities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: targetCategory, name: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || 'Could not save amenity.');
        return;
      }
      onCustomAmenityAdded(data.category, data.name);
      setSelectedAmenities((prev) =>
        prev.includes(data.name) ? prev : [...prev, data.name]
      );
      setCustomCategory(data.category);
      setNewCategoryName('');
      setCustomName('');
      onToast('Custom amenity added and selected for this property.');
    } catch {
      onToast('Could not save amenity.');
    } finally {
      setAddingCustom(false);
    }
  };

  const handlePhotosChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 6) {
      onToast('Up to 6 photos can be selected at once.');
    }
    setSelectedPhotos(files.slice(0, 6));
  };

  const handlePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    if (file.type !== 'application/pdf') {
      onToast('Please choose a PDF file.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onToast('Please select a PDF up to 5 MB.');
      e.target.value = '';
      return;
    }
    setSelectedPdf(file);
    setPdfRemoved(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      const matchedDest = destinations.find((d) => d.name === city);
      let images =
        editingProperty?.images && editingProperty.images.length > 0
          ? editingProperty.images
          : [matchedDest?.image || CITY_IMAGES[city] || ''].filter(Boolean);
      let pdfUrl = pdfRemoved ? '' : editingProperty?.pdfUrl || '';
      let pdfName = pdfRemoved ? '' : editingProperty?.pdfName || '';

      if (selectedPhotos.length > 0 || selectedPdf) {
        const formData = new FormData();
        selectedPhotos.forEach((file) => formData.append('images', file));
        if (selectedPdf) formData.append('pdf', selectedPdf);

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          onToast(uploadData.error || 'File upload failed.');
          setSubmitting(false);
          return;
        }
        if (uploadData.imageUrls && uploadData.imageUrls.length > 0) {
          images = uploadData.imageUrls;
        }
        if (uploadData.pdfUrl) {
          pdfUrl = uploadData.pdfUrl;
          pdfName = uploadData.pdfName;
        }
      }

      const finalAmenities = Array.from(
        new Set([...selectedAmenities, ...extraAmenities])
      );

      const payload = {
        name: name.trim(),
        type,
        city,
        category,
        description: description.trim(),
        amenities: finalAmenities,
        images,
        pdfUrl,
        pdfName,
        active: status === 'Active',
      };

      const res = await fetch(
        editingProperty
          ? `/api/properties/${editingProperty.id}`
          : '/api/properties',
        {
          method: editingProperty ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || 'Could not save property.');
        setSubmitting(false);
        return;
      }

      onSaved(data.property, Boolean(editingProperty));
      onClose();
    } catch {
      onToast('Something went wrong while saving.');
    } finally {
      setSubmitting(false);
    }
  };

  const activePdfName = selectedPdf
    ? selectedPdf.name
    : pdfRemoved
      ? ''
      : editingProperty?.pdfName || '';

  const query = amenitySearch.trim().toLowerCase();

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="formTitle"
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Earth Villas collection</div>
            <h2 id="formTitle">
              {editingProperty ? 'Edit property' : 'Add a property'}
            </h2>
            <p>Enter the details that guests will see on the website.</p>
          </div>
          <button
            className="close-btn"
            type="button"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-section">
            <div className="form-section-title">
              <span>01</span>
              <h3>Property information</h3>
            </div>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="propertyName">
                  Property name <em>*</em>
                </label>
                <input
                  id="propertyName"
                  required
                  maxLength={90}
                  placeholder="e.g. The Aravalli Retreat"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="propertyType">
                  Property type <em>*</em>
                </label>
                <select
                  id="propertyType"
                  required
                  value={type}
                  onChange={(e) =>
                    handleTypeChange(e.target.value as PropertyType)
                  }
                >
                  <option value="Villa">Villa</option>
                  <option value="Resort">Resort</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="propertyCity">
                  City / destination <em>*</em>
                </label>
                <select
                  id="propertyCity"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                >
                  <option value="">Select destination</option>
                  {destinations.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="propertyCategory">
                  BHK / room category <em>*</em>
                </label>
                <select
                  id="propertyCategory"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">Select category</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <div className="field-hint">
                  {type === 'Villa'
                    ? 'Villa categories: 2 BHK through 8 BHK.'
                    : 'Resort categories: 9 BHK and above, or room ranges up to 100 rooms.'}
                </div>
              </div>

              <div className="field">
                <label htmlFor="propertyStatus">Listing status</label>
                <select
                  id="propertyStatus"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as 'Active' | 'Inactive')
                  }
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="field full">
                <label htmlFor="propertyDescription">
                  Property description
                </label>
                <textarea
                  id="propertyDescription"
                  maxLength={1200}
                  placeholder="Describe the property, its setting and what makes the stay special..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="form-section amenity-section">
            <div className="form-section-title">
              <span>02</span>
              <div>
                <h3>Amenities &amp; facilities</h3>
                <p className="section-caption">
                  Select only the amenities actually available at this property.
                  Unselected items will not appear on the website.
                </p>
              </div>
            </div>

            <div className="amenity-toolbar">
              <label className="amenity-search">
                <span>⌕</span>
                <input
                  type="search"
                  placeholder="Search amenities..."
                  value={amenitySearch}
                  onChange={(e) => setAmenitySearch(e.target.value)}
                />
              </label>
              <div className="amenity-toolbar-actions">
                <span className="selected-count">
                  {selectedAmenities.length} selected
                </span>
                <button
                  className="amenity-clear"
                  type="button"
                  onClick={() => {
                    setSelectedAmenities([]);
                    setAmenitySearch('');
                  }}
                >
                  Clear selection
                </button>
              </div>
            </div>

            <div className="custom-amenity-panel">
              <div className="custom-amenity-heading">
                <strong>Need another amenity?</strong>
                <small>
                  Add a new option to the amenity library. It will remain
                  available for future properties.
                </small>
              </div>
              <div className="custom-amenity-controls">
                <select
                  aria-label="Amenity category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                >
                  {Object.keys(mergedLibrary).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__NEW__">＋ Add new category...</option>
                </select>
                <input
                  type="text"
                  maxLength={55}
                  placeholder="Enter amenity name"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomAmenity();
                    }
                  }}
                />
                <button
                  className="btn btn-secondary"
                  type="button"
                  disabled={addingCustom}
                  onClick={handleAddCustomAmenity}
                >
                  ＋ {addingCustom ? 'Adding...' : 'Add amenity'}
                </button>
              </div>
              {customCategory === '__NEW__' && (
                <div style={{ marginTop: '8px' }}>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Enter new category name (e.g. Spa & Wellness)"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    style={{
                      width: '100%',
                      height: '37px',
                      border: '1px solid #dedbd3',
                      background: '#fff',
                      padding: '0 10px',
                      fontSize: '9px',
                    }}
                  />
                </div>
              )}
            </div>

            <div className="amenity-groups">
              {Object.entries(mergedLibrary).map(
                ([cat, items], index) => {
                  const visibleItems = query
                    ? items.filter((item) =>
                        item.toLowerCase().includes(query)
                      )
                    : items;
                  if (query && visibleItems.length === 0) return null;

                  const selectedInCat = items.filter((item) =>
                    selectedAmenities.includes(item)
                  ).length;

                  return (
                    <details
                      className="amenity-category"
                      key={cat}
                      open={index === 0 || selectedInCat > 0 || Boolean(query)}
                    >
                      <summary>
                        <span className="amenity-number">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="amenity-heading">
                          <strong>{cat}</strong>
                          <small>{items.length} available options</small>
                        </span>
                        <span
                          className={`amenity-count${selectedInCat > 0 ? ' has-selection' : ''}`}
                        >
                          {selectedInCat} selected
                        </span>
                        <button
                          type="button"
                          disabled={deletingCategory === cat}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDeleteCustomCategory(cat);
                          }}
                          style={{
                            fontSize: '9px',
                            padding: '3px 8px',
                            border: '1px solid #e5c9c5',
                            background: '#fdf7f6',
                            color: '#a33a2b',
                            cursor: 'pointer',
                            marginLeft: '6px',
                          }}
                          title={`Delete ${cat} category`}
                        >
                          {deletingCategory === cat ? 'Deleting...' : 'Delete'}
                        </button>
                        <span className="amenity-chevron">⌄</span>
                      </summary>
                      <div className="amenity-options">
                        {visibleItems.map((item) => (
                          <label className="amenity-option" key={item}>
                            <input
                              type="checkbox"
                              checked={selectedAmenities.includes(item)}
                              onChange={() => toggleAmenity(item)}
                            />
                            <span>{item}</span>
                          </label>
                        ))}
                      </div>
                    </details>
                  );
                }
              )}
            </div>

            <div className="field-hint amenity-note">
              Tip: Select all facilities that your team has verified for this
              villa or resort.
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-title">
              <span>03</span>
              <h3>Property photos</h3>
            </div>
            <label className="upload-box" htmlFor="propertyPhotos">
              <span className="upload-icon">▧</span>
              <span className="upload-copy">
                <strong>Upload property images</strong>
                <small>
                  JPG, PNG or WebP · Select multiple images · Up to 6 photos
                </small>
              </span>
              <span className="upload-choose">Choose files</span>
              <input
                id="propertyPhotos"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handlePhotosChange}
              />
            </label>
            {photoPreviews.length > 0 && (
              <div className="preview-grid">
                {photoPreviews.map((p, idx) => (
                  <div className="preview-item" key={idx}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.src} alt={p.alt} />
                  </div>
                ))}
              </div>
            )}
            <div className="field-hint" style={{ marginTop: '8px' }}>
              Selecting new photos replaces the current gallery. Leave empty to
              keep existing photos.
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-title">
              <span>04</span>
              <h3>Property information PDF</h3>
            </div>
            <label className="upload-box" htmlFor="propertyPdf">
              <span className="upload-icon">▤</span>
              <span className="upload-copy">
                <strong>Upload property PDF</strong>
                <small>
                  PDF document · Max 5 MB · Upload or replace the property
                  information file
                </small>
              </span>
              <span className="upload-choose">Choose PDF</span>
              <input
                id="propertyPdf"
                type="file"
                accept="application/pdf"
                onChange={handlePdfChange}
              />
            </label>
            {activePdfName && (
              <div className="pdf-file">
                <span className="pdf-icon">▤</span>
                <span title={activePdfName}>{activePdfName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPdf(null);
                    setPdfRemoved(true);
                  }}
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="form-footer">
            <button
              className="btn btn-secondary"
              type="button"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : editingProperty
                  ? 'Update property ↗'
                  : 'Save property ↗'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
