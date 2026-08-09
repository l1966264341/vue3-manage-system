export const generateDatasetInsightService = data =>
  fetch('/api/ai/insight', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  }).then(async res => {
    const result = await res.json().catch(() => ({}))

    if (!res.ok) {
      return Promise.reject(result)
    }

    return result
  })
