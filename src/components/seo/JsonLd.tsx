type JsonLdProps = {
  data: Record<string, unknown>
}

/**
 * Renders a JSON-LD block. `<` is escaped so a title or tag containing
 * `</script>` cannot break out of the element.
 */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}
