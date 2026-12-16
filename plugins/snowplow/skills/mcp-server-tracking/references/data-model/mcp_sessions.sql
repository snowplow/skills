with

tool_calls as (
    select * from {{TOOL_CALLS_TABLE}}
    where session_id is not null
),

final as (
    select
        session_id,
        any_value(app_id) as app_id,
        any_value(organization_id) as organization_id,
        any_value(protocol_version) as protocol_version,
        min(derived_tstamp) as first_call_at,
        max(derived_tstamp) as last_call_at,
        datediff('second', min(derived_tstamp), max(derived_tstamp)) as duration_seconds,
        count(*) as ct_calls,
        listagg(tool_name, ' > ') within group (order by call_position) as tool_sequence,
        boolor_agg(tool_operation = 'write' and outcome = 'succeeded') as has_accepted_write,
        max_by(outcome, call_position) as last_call_outcome,
        count_if(outcome = 'failed') as ct_failed_calls,
        count_if(outcome = 'denied') as ct_denied_calls,
        count_if(outcome = 'invalid_arguments') as ct_invalid_argument_calls
    from tool_calls
    group by 1
)

select * from final
