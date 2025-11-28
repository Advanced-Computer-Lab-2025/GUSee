const CONFERENCE_BASE_LOCATIONS = ['GUC Cairo', 'GUC Berlin', 'Online', 'Other'];

export const resolveConferenceLocation = (rawValue) => {
  const value = (rawValue || '').trim();
  if (!value) {
    return { location: 'Other', venue: undefined };
  }

  const lower = value.toLowerCase();
  const exactMatch = CONFERENCE_BASE_LOCATIONS.find(
    (option) => option.toLowerCase() === lower
  );
  if (exactMatch) {
    return { location: exactMatch, venue: undefined };
  }

  const prefixMatch = CONFERENCE_BASE_LOCATIONS.find((option) =>
    lower.startsWith(option.toLowerCase())
  );
  if (prefixMatch) {
    return { location: prefixMatch, venue: value };
  }

  return { location: 'Other', venue: value };
};

export const getConferenceLocationLabel = (conference = {}) => {
  if (conference.venue && conference.venue.trim()) {
    return conference.venue;
  }
  return conference.location || '';
};

export const CONFERENCE_LOCATIONS = CONFERENCE_BASE_LOCATIONS;


