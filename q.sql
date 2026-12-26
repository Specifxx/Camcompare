select 'fb', json_agg(json_build_object('id',id,'at',created_at::date,'kind',kind,'msg',message,'email',email,'page',page,'market',market) order by id) from feedback;
select 'reports', json_agg(to_jsonb(r)) from community_reports r;
select 'requests', json_agg(to_jsonb(r)) from community_requests r;
