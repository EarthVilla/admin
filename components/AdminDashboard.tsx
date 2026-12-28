'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import '@/app/admin.css';
import { Property } from '@/lib/constants';
import { DestinationItem } from '@/lib/destinations';
import PropertyFormModal from './PropertyFormModal';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

interface AdminDashboardProps {
  initialProperties: Property[];
  initialDestinations: DestinationItem[];
  initialCustomAmenities: Record<string, string[]>;
  adminEmail?: string;
}

function niceDate(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default function AdminDashboard({
  initialProperties,
  initialDestinations,
  initialCustomAmenities,
  adminEmail = 'Workspace Admin',
}: AdminDashboardProps) {
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>(initialProperties);
  const [destinations, setDestinations] =
    useState<DestinationItem[]>(initialDestinations);
  const [customAmenities, setCustomAmenities] = useState<
    Record<string, string[]>
  >(initialCustomAmenities);
  const [view, setView] = useState<'overview' | 'properties' | 'destinations'>(
    'overview'
  );
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [cityFilter, setCityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Property | null>(null);
  const [toast, setToast] = useState('');

  // Destinations view state
  const [newDestName, setNewDestName] = useState('');
  const [newDestFile, setNewDestFile] = useState<File | null>(null);
  const [destSubmitting, setDestSubmitting] = useState(false);

  const newDestPreviewUrl = useMemo(() => {
    if (!newDestFile) return '';
    return URL.createObjectURL(newDestFile);
  }, [newDestFile]);

  useEffect(() => {
    return () => {
      if (newDestPreviewUrl) URL.revokeObjectURL(newDestPreviewUrl);
    };
  }, [newDestPreviewUrl]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    if (!deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeleteTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteTarget]);

  const stats = useMemo(() => {
    const active = properties.filter((p) => p.active).length;
    const inactive = properties.length - active;
    const villas = properties.filter((p) => p.type === 'Villa').length;
    const resorts = properties.filter((p) => p.type === 'Resort').length;
    return [
      [
        'Total properties',
        properties.length,
        '▤',
        'Across all approved destinations',
      ],
      [
        'Active listings',
        active,
        '✓',
        `${inactive} inactive listing${inactive === 1 ? '' : 's'}`,
      ],
      ['Private villas', villas, '⌂', '2 BHK to 8 BHK'],
      ['Resort stays', resorts, '▥', '9 BHK+ / up to 100 rooms'],
    ] as const;
  }, [properties]);

  const sortedProperties = useMemo(
    () =>
      [...properties].sort((a, b) => {
        const ta = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const tb = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return tb - ta;
      }),
    [properties]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedProperties.filter(
      (p) =>
        (p.name.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)) &&
        (typeFilter === 'All' || p.type === typeFilter) &&
        (cityFilter === 'All' || p.city === cityFilter) &&
        (statusFilter === 'All' ||
          (statusFilter === 'Active' ? p.active : !p.active))
    );
  }, [sortedProperties, search, typeFilter, cityFilter, statusFilter]);

  const switchView = (next: 'overview' | 'properties' | 'destinations') => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleStatus = async (p: Property) => {
    const res = await fetch(`/api/properties/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !p.active }),
    });
    if (!res.ok) {
      notify('Could not update property status.');
      return;
    }
    const { property } = await res.json();
    setProperties((prev) => prev.map((x) => (x.id === p.id ? property : x)));
    notify('Property status updated.');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/properties/${target.id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      notify('Could not delete property.');
      return;
    }
    setProperties((prev) => prev.filter((x) => x.id !== target.id));
    notify('Property deleted.');
  };

  const handleSaved = (saved: Property, isEdit: boolean) => {
    setProperties((prev) =>
      isEdit
        ? prev.map((x) => (x.id === saved.id ? saved : x))
        : [saved, ...prev]
    );
    notify(
      isEdit
        ? 'Property updated successfully.'
        : 'Property added successfully.'
    );
  };

  const uploadDestinationImage = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('images', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok || !data.imageUrls?.[0]) {
      throw new Error(data.error || 'Could not upload destination image.');
    }
    return data.imageUrls[0];
  };

  const handleAddDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (destSubmitting) return;
    const cleanName = newDestName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2) {
      notify('Enter a destination name with at least 2 characters.');
      return;
    }

    setDestSubmitting(true);
    try {
      let image = '';
      if (newDestFile) {
        image = await uploadDestinationImage(newDestFile);
      }

      const res = await fetch('/api/destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName, image }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not add destination.');
        return;
      }
      setDestinations((prev) => [...prev, data.destination]);
      setNewDestName('');
      setNewDestFile(null);
      notify(
        `${cleanName} added${image ? ' with cover image' : ''}.`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not add destination.'
      );
    } finally {
      setDestSubmitting(false);
    }
  };

  const handleUpdateDestinationImage = async (city: string, file: File) => {
    try {
      const image = await uploadDestinationImage(file);
      const res = await fetch('/api/destinations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: city, image }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not update cover image.');
        return;
      }
      setDestinations((prev) =>
        prev.map((d) => (d.name === city ? data.destination : d))
      );
      notify(`${city} cover image updated.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not process image.'
      );
    }
  };

  const handleRemoveDestinationImage = async (city: string) => {
    if (!window.confirm(`Remove the cover image for ${city}?`)) return;
    const res = await fetch('/api/destinations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: city, image: '' }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not remove cover image.');
      return;
    }
    setDestinations((prev) =>
      prev.map((d) => (d.name === city ? data.destination : d))
    );
    notify(`${city} cover image removed.`);
  };

  const handleRemoveDestination = async (city: string) => {
    if (properties.some((p) => p.city === city)) {
      notify(
        'This destination is assigned to a property. Reassign or remove that property first.'
      );
      return;
    }
    if (!window.confirm(`Remove ${city} from the destinations list?`)) return;
    const res = await fetch('/api/destinations', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: city }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not remove destination.');
      return;
    }
    setDestinations((prev) => prev.filter((d) => d.name !== city));
    if (cityFilter === city) setCityFilter('All');
    notify(`${city} removed.`);
  };

  const renderTable = (items: Property[], compact = false) => {
    if (items.length === 0) {
      return (
        <div className="empty-state">
          <strong>No properties found</strong>
          {compact
            ? 'Add a property to start building your collection.'
            : 'Try changing your search or filters.'}
        </div>
      );
    }

    return (
      <table className="table">
        <thead>
          <tr>
            <th>Property</th>
            <th>Type</th>
            <th>Destination</th>
            <th>Category</th>
            <th>Status</th>
            <th>Last updated</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td>
                <div className="property-cell">
                  <div className="thumb">
                    {p.images && p.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0]} alt="" />
                    ) : p.type === 'Villa' ? (
                      'V'
                    ) : (
                      'R'
                    )}
                  </div>
                  <div className="property-info">
                    <strong>{p.name}</strong>
                    <small>
                      {p.pdfName ? 'PDF attached' : 'No PDF attached'}
                    </small>
                  </div>
                </div>
              </td>
              <td>
                <span className="type-pill">{p.type}</span>
              </td>
              <td>{p.city}</td>
              <td>{p.category}</td>
              <td>
                <span className={`status ${p.active ? '' : 'inactive'}`}>
                  {p.active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td>{niceDate(p.updatedAt || p.createdAt)}</td>
              <td>
                <div className="row-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProperty(p);
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => handleToggleStatus(p)}>
                    {p.active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    aria-label={`Delete ${p.name}`}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <div className="ev-admin">
      <div className="app">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">E</div>
            <div>
              <div className="brand-name">EARTH VILLAS</div>
              <div className="brand-sub">BY BOOKING VAULT · ADMIN</div>
            </div>
          </div>

          <div className="workspace-label">Workspace</div>
          <nav className="nav" aria-label="Main navigation">
            <button
              type="button"
              className={view === 'overview' ? 'active' : ''}
              onClick={() => switchView('overview')}
            >
              <span className="nav-icon">◫</span> Overview
            </button>
            <button
              type="button"
              className={view === 'properties' ? 'active' : ''}
              onClick={() => switchView('properties')}
            >
              <span className="nav-icon">▤</span> Properties
            </button>
            <button
              type="button"
              className={view === 'destinations' ? 'active' : ''}
              onClick={() => switchView('destinations')}
            >
              <span className="nav-icon">⌖</span> Destinations
            </button>
            <a href={SITE_URL} target="_blank" rel="noopener noreferrer">
              <span className="nav-icon">↗</span> View website
            </a>
            <button
              type="button"
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                router.push('/login');
                router.refresh();
              }}
            >
              <span className="nav-icon">⎋</span> Sign out
            </button>
          </nav>

          <div className="sidebar-bottom">
            <div className="admin-user">
              <div className="avatar">A</div>
              <div>
                <strong>{adminEmail}</strong>
                <small>Earth Villas team</small>
              </div>
            </div>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <div />
            <div className="top-right">
              <div className="top-status">
                <span className="live-dot" /> MongoDB connected
              </div>
              <div className="top-divider" />
              <div className="top-profile">
                <div className="avatar">A</div>
                <span>Admin</span>
              </div>
            </div>
          </header>

          <div className="content">
            {view === 'overview' && (
              <section>
                <div className="page-head">
                  <div>
                    <div className="eyebrow">Your collection at a glance</div>
                    <h1>Overview</h1>
                    <p>
                      Manage your private villas and resort stays from one
                      place.
                    </p>
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => switchView('properties')}
                    >
                      View properties <span>↗</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        setEditingProperty(null);
                        setFormOpen(true);
                      }}
                    >
                      <span style={{ fontSize: '15px' }}>＋</span> Add property
                    </button>
                  </div>
                </div>

                <div className="stats">
                  {stats.map(([label, value, icon, note]) => (
                    <article className="stat" key={label}>
                      <div className="stat-top">
                        <span>{label}</span>
                        <span className="stat-icon">{icon}</span>
                      </div>
                      <strong className="stat-value">
                        {String(value).padStart(2, '0')}
                      </strong>
                      <div className="stat-note">{note}</div>
                    </article>
                  ))}
                </div>

                <div className="overview-grid">
                  <section className="panel">
                    <div className="panel-head">
                      <div>
                        <h2 className="panel-title">
                          Recently added properties
                        </h2>
                        <div className="panel-subtitle">
                          A quick look at your latest listings
                        </div>
                      </div>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => switchView('properties')}
                      >
                        View all properties ↗
                      </button>
                    </div>
                    <div className="table-wrap">
                      {renderTable(sortedProperties.slice(0, 5), true)}
                    </div>
                  </section>

                  <div>
                    <section className="panel">
                      <div className="panel-head">
                        <div>
                          <h2 className="panel-title">Visitor journey</h2>
                          <div className="panel-subtitle">
                            How guests discover a stay
                          </div>
                        </div>
                      </div>
                      <div className="panel-body">
                        <div className="journey">
                          <div className="journey-step">
                            <div className="step-num">01</div>
                            <div className="step-copy">
                              <strong>Property type</strong>
                              <small>Villa or Resort</small>
                            </div>
                          </div>
                          <div className="journey-step">
                            <div className="step-num">02</div>
                            <div className="step-copy">
                              <strong>Category</strong>
                              <small>2–8 BHK or resort room range</small>
                            </div>
                          </div>
                          <div className="journey-step">
                            <div className="step-num">03</div>
                            <div className="step-copy">
                              <strong>Destination</strong>
                              <small>Choose from available destinations</small>
                            </div>
                          </div>
                          <div className="journey-step">
                            <div className="step-num">04</div>
                            <div className="step-copy">
                              <strong>Property details</strong>
                              <small>Photos, PDF and amenities</small>
                            </div>
                          </div>
                        </div>
                        <div className="rules-note">
                          <strong>Final action:</strong> Guests send an enquiry
                          to your team through WhatsApp. A request is not a
                          confirmed reservation.
                        </div>
                      </div>
                    </section>

                    <section className="panel">
                      <div className="panel-head">
                        <div>
                          <h2 className="panel-title">Destinations</h2>
                          <div className="panel-subtitle">
                            Locations available for Villa and Resort listings
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => switchView('destinations')}
                        >
                          Manage destinations ↗
                        </button>
                      </div>
                      <div className="panel-body">
                        <div className="destination-tags">
                          {destinations.map((d) => (
                            <span key={d.name}>{d.name}</span>
                          ))}
                        </div>
                        <div
                          className="rules-note"
                          style={{ marginTop: '13px' }}
                        >
                          Manage destination options from the{' '}
                          <strong>Destinations</strong> section. New locations
                          become available in the property form and filters.
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              </section>
            )}

            {view === 'properties' && (
              <section>
                <div className="page-head">
                  <div>
                    <div className="eyebrow">Collection management</div>
                    <h1>Properties</h1>
                    <p>
                      Add, update and organise every stay in your collection.
                    </p>
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        setEditingProperty(null);
                        setFormOpen(true);
                      }}
                    >
                      <span style={{ fontSize: '15px' }}>＋</span> Add property
                    </button>
                  </div>
                </div>

                <section className="panel">
                  <div className="properties-toolbar">
                    <div className="filter-left">
                      <label className="searchbox">
                        <span>⌕</span>
                        <input
                          type="search"
                          placeholder="Search property or destination..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </label>
                      <select
                        className="filter-select"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                      >
                        <option value="All">All property types</option>
                        <option value="Villa">Villa</option>
                        <option value="Resort">Resort</option>
                      </select>
                      <select
                        className="filter-select"
                        value={cityFilter}
                        onChange={(e) => setCityFilter(e.target.value)}
                      >
                        <option value="All">All destinations</option>
                        {destinations.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <select
                        className="filter-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="All">All statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="filter-right">
                      <span className="result-count">
                        {filteredList.length}{' '}
                        {filteredList.length === 1 ? 'property' : 'properties'}
                      </span>
                    </div>
                  </div>
                  <div className="table-wrap">{renderTable(filteredList)}</div>
                  <div className="properties-table-foot">
                    <span>Property data is synced with MongoDB Atlas.</span>
                    <span>
                      Showing {filteredList.length} of {properties.length}
                    </span>
                  </div>
                </section>
              </section>
            )}

            {view === 'destinations' && (
              <section>
                <div className="page-head">
                  <div>
                    <div className="eyebrow">Location management</div>
                    <h1>Destinations</h1>
                    <p>
                      Add destinations where Earth Villas properties are
                      available. Added locations will appear in property forms
                      and filters.
                    </p>
                  </div>
                </div>

                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2 className="panel-title">Add a destination</h2>
                      <div className="panel-subtitle">
                        The destination name will be available for both Villa
                        and Resort listings.
                      </div>
                    </div>
                  </div>
                  <div className="panel-body">
                    <form
                      className="destination-add-form"
                      onSubmit={handleAddDestination}
                    >
                      <label className="destination-input-wrap">
                        <span>Destination name</span>
                        <input
                          type="text"
                          maxLength={45}
                          placeholder="e.g. Jaipur"
                          required
                          value={newDestName}
                          onChange={(e) => setNewDestName(e.target.value)}
                        />
                      </label>
                      <label className="destination-image-field">
                        <span>Destination cover image</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            setNewDestFile(e.target.files?.[0] || null)
                          }
                        />
                      </label>
                      <button
                        className="btn btn-primary"
                        type="submit"
                        disabled={destSubmitting}
                      >
                        <span>＋</span>{' '}
                        {destSubmitting ? 'Adding...' : 'Add destination'}
                      </button>
                    </form>
                    {newDestPreviewUrl && (
                      <div className="new-destination-preview">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={newDestPreviewUrl}
                          alt="Destination image preview"
                        />
                        <span>Selected cover image preview</span>
                      </div>
                    )}
                    <div className="field-hint" style={{ marginTop: '10px' }}>
                      Upload a JPG, PNG or WebP cover image. This image will be
                      used on the public-facing destination cards.
                    </div>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2 className="panel-title">Available destinations</h2>
                      <div className="panel-subtitle">
                        {destinations.length}{' '}
                        {destinations.length === 1
                          ? 'destination'
                          : 'destinations'}
                      </div>
                    </div>
                  </div>
                  <div className="panel-body">
                    <div className="destination-management-grid">
                      {destinations.map((d, index) => {
                        const used = properties.filter(
                          (p) => p.city === d.name
                        ).length;
                        const hasImage = Boolean(d.image);
                        return (
                          <article
                            className="destination-admin-item"
                            key={d.name}
                          >
                            <div className="destination-admin-main">
                              <div className="destination-admin-photo">
                                {d.image ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={d.image}
                                    alt={`${d.name} destination cover`}
                                  />
                                ) : (
                                  <div className="no-destination-image">
                                    {d.name.slice(0, 1).toUpperCase()}
                                  </div>
                                )}
                              </div>
                              <div className="destination-admin-copy">
                                <span className="destination-admin-number">
                                  {String(index + 1).padStart(2, '0')}
                                </span>
                                <div>
                                  <strong>{d.name}</strong>
                                </div>
                              </div>
                            </div>
                            <div className="destination-admin-controls">
                              <label className="destination-image-upload">
                                {hasImage ? 'Change image' : 'Upload image'}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) {
                                      handleUpdateDestinationImage(d.name, f);
                                    }
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {hasImage && (
                                <button
                                  type="button"
                                  className="destination-remove"
                                  onClick={() =>
                                    handleRemoveDestinationImage(d.name)
                                  }
                                >
                                  Remove image
                                </button>
                              )}
                              <button
                                type="button"
                                className="destination-remove"
                                title={
                                  used > 0
                                    ? 'A property is currently assigned to this destination'
                                    : undefined
                                }
                                onClick={() => handleRemoveDestination(d.name)}
                              >
                                Remove
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </section>
            )}
          </div>
        </main>
      </div>

      {formOpen && (
        <PropertyFormModal
          key={editingProperty?.id || 'new'}
          open={formOpen}
          editingProperty={editingProperty}
          destinations={destinations}
          customAmenities={customAmenities}
          onCustomAmenityAdded={(category, name) =>
            setCustomAmenities((prev) => ({
              ...prev,
              [category]: [...(prev[category] || []), name],
            }))
          }
          onCustomCategoryDeleted={(category) =>
            setCustomAmenities((prev) => {
              const next = { ...prev };
              delete next[category];
              return next;
            })
          }
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
          onToast={notify}
        />
      )}

      {deleteTarget && (
        <div
          className="confirm-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="confirm-box">
            <h3>Delete this property?</h3>
            <p>
              “{deleteTarget.name}” will be permanently removed from the
              database. This action cannot be undone.
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={confirmDelete}
              >
                Delete property
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
