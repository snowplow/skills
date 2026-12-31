with

events as (
    select * from {{ATOMIC_EVENTS_TABLE}}
    where event_vendor = '{{VENDOR}}'
        and event_name = 'tool_called'
    qualify row_number() over (partition by event_id order by load_tstamp desc) = 1
),

tool_calls as (
    select
        event_id,
        app_id,
        collector_tstamp,
        derived_tstamp,
        dateadd('millisecond', -unstruct_event_{{VENDOR_COLUMN}}_tool_called_1:duration_ms::number, derived_tstamp) as started_at,
        load_tstamp,
        unstruct_event_{{VENDOR_COLUMN}}_tool_called_1:outcome::string as outcome,
        unstruct_event_{{VENDOR_COLUMN}}_tool_called_1:duration_ms::number as duration_ms,
        contexts_{{VENDOR_COLUMN}}_organization_1[0]:id::string as organization_id,
        contexts_{{VENDOR_COLUMN}}_requester_1[0]:id::string as requester_id,
        contexts_{{VENDOR_COLUMN}}_requester_1[0]:credential_type::string as requester_credential_type,
        contexts_{{VENDOR_COLUMN}}_mcp_connection_1[0]:id::string as session_id,
        contexts_{{VENDOR_COLUMN}}_mcp_connection_1[0]:protocol_version::string as protocol_version,
        contexts_{{VENDOR_COLUMN}}_mcp_connection_1[0]:capabilities::array as capabilities,
        contexts_{{VENDOR_COLUMN}}_mcp_client_1[0]:name::string as client_name,
        contexts_{{VENDOR_COLUMN}}_mcp_client_1[0]:version::string as client_version,
        contexts_{{VENDOR_COLUMN}}_mcp_client_1[0]:declared_protocol_version::string as client_declared_protocol_version,
        contexts_{{VENDOR_COLUMN}}_mcp_client_1[0]:extensions::array as client_extensions,
        contexts_{{VENDOR_COLUMN}}_tool_1[0]:name::string as tool_name,
        contexts_{{VENDOR_COLUMN}}_tool_1[0]:operation::string as tool_operation,
        contexts_{{VENDOR_COLUMN}}_resource_1[0]:type::string as resource_type,
        contexts_{{VENDOR_COLUMN}}_resource_1[0]:service::string as resource_service,
        contexts_{{VENDOR_COLUMN}}_resource_1[0]:id::string as resource_id,
        contexts_{{VENDOR_COLUMN}}_resource_1 as resources
    from events
    where unstruct_event_{{VENDOR_COLUMN}}_tool_called_1:surface::string = 'mcp'
),

-- calls with no session id have no position and no neighbours
sequenced as (
    select
        *,
        iff(session_id is not null, row_number() over (partition by session_id order by started_at, event_id), null) as call_position,
        iff(session_id is not null, lag(tool_name) over (partition by session_id order by started_at, event_id), null) as previous_tool_name,
        iff(session_id is not null, lead(tool_name) over (partition by session_id order by started_at, event_id), null) as next_tool_name
    from tool_calls
),

final as (
    select
        event_id,
        app_id,
        collector_tstamp,
        derived_tstamp,
        started_at,
        load_tstamp,
        session_id,
        call_position,
        previous_tool_name,
        next_tool_name,
        organization_id,
        requester_id,
        requester_credential_type,
        client_name,
        client_version,
        protocol_version,
        client_declared_protocol_version,
        capabilities,
        client_extensions,
        tool_name,
        tool_operation,
        resource_type,
        resource_service,
        resource_id,
        resources,
        outcome,
        duration_ms
    from sequenced
)

select * from final
